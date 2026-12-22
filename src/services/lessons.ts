import { getSupabase } from '@/infrastructure/supabase';
import { uploadFile, removeFile, Bucket } from '@/infrastructure/storage';
import { invokeEdgeFunction } from '@/infrastructure/edge-functions';
import { toAppError, AppError } from '@/core/errors';
import type { Lesson, LessonDocument, KnowledgeUnit, UUID } from '@/types/models';
import { cachedQuery } from './cache';

export async function getLesson(lessonId: UUID): Promise<Lesson | null> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('lessons')
    .select('*')
    .eq('id', lessonId)
    .maybeSingle();
  if (error) throw toAppError(error);
  return data ? mapLesson(data) : null;
}

export async function listLessons(chapterId: UUID): Promise<Lesson[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('lessons')
    .select('*')
    .eq('chapter_id', chapterId)
    .is('deleted_at', null)
    .order('order_index');
  if (error) throw toAppError(error);
  return (data ?? []).map(mapLesson);
}

export async function listLessonsForSubject(subjectId: UUID): Promise<Lesson[]> {
  const supabase = getSupabase();
  const { data: chapterRows, error: chapterError } = await supabase
    .from('chapters')
    .select('id')
    .eq('subject_id', subjectId)
    .is('deleted_at', null);
  if (chapterError) throw toAppError(chapterError);
  const groups = await Promise.all((chapterRows ?? []).map((chapter) => listLessons(chapter.id as string)));
  return groups.flat();
}

export async function createLesson(
  chapterId: UUID,
  userId: UUID,
  title: string,
  orderIndex: number,
): Promise<Lesson> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('lessons')
    .insert({ chapter_id: chapterId, user_id: userId, title, order_index: orderIndex, ai_analysis_status: 'pending' })
    .select()
    .single();
  if (error) throw toAppError(error);
  return mapLesson(data);
}

export async function updateLesson(id: UUID, patch: { title?: string; difficulty?: number; objectives?: string[] }): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase
    .from('lessons')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw toAppError(error);
}

export async function reorderLessons(lessonIds: UUID[]): Promise<void> {
  const supabase = getSupabase();
  const updates = lessonIds.map((id, i) => ({ id, order_index: i }));
  const { error } = await supabase.from('lessons').upsert(updates, { onConflict: 'id' });
  if (error) throw toAppError(error);
}

export async function deleteLesson(id: UUID): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase
    .from('lessons')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw toAppError(error);
}

export async function listDocuments(lessonId: UUID): Promise<LessonDocument[]> {
  return cachedQuery(`documents:${lessonId}`, async () => {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from('lesson_documents')
      .select('*')
      .eq('lesson_id', lessonId)
      .order('created_at');
    if (error) throw toAppError(error);
    return (data ?? []).map((row) => ({
      id: row.id as string,
      lessonId: row.lesson_id as string,
      userId: row.user_id as string,
      storagePath: row.storage_path as string,
      kind: row.kind as LessonDocument['kind'],
      pageCount: row.page_count as number,
      originalText: (row.original_text as string | null) ?? null,
      createdAt: row.created_at as string,
    }));
  });
}

export async function getDocumentUrl(storagePath: string): Promise<string> {
  const { getSignedUrl } = await import('@/infrastructure/storage');
  return getSignedUrl('lesson-documents', storagePath);
}

export interface ImportDocumentInput {
  lessonId: UUID;
  userId: UUID;
  fileUri: string;
  fileName: string;
  mimeType: string;
  kind: 'photo' | 'pdf' | 'other';
  base64: string;
}

export async function importDocument(input: ImportDocumentInput): Promise<LessonDocument> {
  const ext = input.fileName.includes('.') ? input.fileName.split('.').pop()! : 'bin';
  const storagePath = `${input.userId}/${input.lessonId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const binary = Uint8Array.from(atob(input.base64), (c) => c.charCodeAt(0));
  await uploadFile('lesson-documents' as Bucket, storagePath, binary, input.mimeType);

  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('lesson_documents')
    .insert({
      lesson_id: input.lessonId,
      user_id: input.userId,
      storage_path: storagePath,
      kind: input.kind,
      page_count: input.kind === 'photo' ? 1 : 0,
    })
    .select()
    .single();
  if (error) {
    await removeFile('lesson-documents' as Bucket, [storagePath]).catch(() => undefined);
    throw toAppError(error);
  }

  await supabase
    .from('lessons')
    .update({ ai_analysis_status: 'processing', updated_at: new Date().toISOString() })
    .eq('id', input.lessonId);

  invokeEdgeFunction<{ documentId: string; lessonId: string }, { status: string }>('analyze-document', {
    documentId: data.id as string,
    lessonId: input.lessonId,
  }).catch(() => undefined);

  return {
    id: data.id as string,
    lessonId: data.lesson_id as string,
    userId: data.user_id as string,
    storagePath: data.storage_path as string,
    kind: data.kind as LessonDocument['kind'],
    pageCount: data.page_count as number,
    originalText: null,
    createdAt: data.created_at as string,
  };
}

export async function deleteDocument(doc: LessonDocument): Promise<void> {
  await removeFile('lesson-documents' as Bucket, [doc.storagePath]);
  const supabase = getSupabase();
  const { error } = await supabase.from('lesson_documents').delete().eq('id', doc.id);
  if (error) throw toAppError(error);
}

export async function listKnowledge(lessonId: UUID): Promise<KnowledgeUnit[]> {
  return cachedQuery(`knowledge:${lessonId}`, async () => {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from('extracted_knowledge')
      .select('*')
      .eq('lesson_id', lessonId)
      .order('weight', { ascending: false });
    if (error) throw toAppError(error);
    return (data ?? []).map((row) => ({
      id: row.id as string,
      lessonId: row.lesson_id as string,
      userId: row.user_id as string,
      label: row.label as string,
      content: row.content as string,
      unitType: row.unit_type as KnowledgeUnit['unitType'],
      weight: row.weight as number,
      difficulty: row.difficulty as number,
      prerequisites: (row.prerequisites as string[]) ?? [],
      isExternalComplement: row.is_external_complement as boolean,
      sourceDocumentId: (row.source_document_id as string | null) ?? null,
      confidence: row.confidence as number,
      version: row.version as number,
      createdAt: row.created_at as string,
    }));
  });
}

export async function saveKnowledgeCorrection(unit: KnowledgeUnit, patch: { label: string; content: string }): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase
    .from('extracted_knowledge')
    .update({
      label: patch.label,
      content: patch.content,
      version: unit.version + 1,
      confidence: 1,
    })
    .eq('id', unit.id);
  if (error) throw toAppError(error);
}

export function decodeBase64(base64: string): Uint8Array {
  if (typeof atob === 'function') {
    return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  }
  throw new AppError('storage', 'Encodage non supporté sur cette plateforme.');
}

function mapLesson(row: Record<string, unknown>): Lesson {
  return {
    id: row.id as string,
    chapterId: row.chapter_id as string,
    userId: row.user_id as string,
    title: row.title as string,
    orderIndex: row.order_index as number,
    difficulty: row.difficulty as number,
    estimatedMinutes: row.estimated_minutes as number,
    objectives: (row.objectives as string[]) ?? [],
    prerequisites: (row.prerequisites as string[]) ?? [],
    aiAnalysisStatus: (row.ai_analysis_status ?? 'pending') as Lesson['aiAnalysisStatus'],
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    deletedAt: (row.deleted_at as string | null) ?? null,
  };
}

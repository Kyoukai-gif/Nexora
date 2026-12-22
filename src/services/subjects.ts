import { getSupabase } from '@/infrastructure/supabase';
import { toAppError } from '@/core/errors';
import type { Subject, Chapter, UUID } from '@/types/models';
import { cachedQuery } from './cache';

export async function listSubjects(userId: UUID): Promise<Subject[]> {
  return cachedQuery(`subjects:${userId}`, async () => {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from('subjects')
      .select('*')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('created_at');
    if (error) throw toAppError(error);
    return (data ?? []).map(mapSubject);
  });
}

export async function createSubject(
  userId: UUID,
  name: string,
  color: string,
  details: { difficulty?: number; relationship?: Subject['relationship']; comment?: string } = {},
): Promise<Subject> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('subjects')
    .insert({
      user_id: userId,
      name,
      color,
      difficulty: details.difficulty ?? 5,
      relationship: details.relationship ?? 'neutral',
      comment: details.comment?.trim() || null,
    })
    .select()
    .single();
  if (error) throw toAppError(error);
  return mapSubject(data);
}

export async function updateSubject(
  id: UUID,
  patch: { name?: string; color?: string; difficulty?: number; relationship?: Subject['relationship']; comment?: string | null },
): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase
    .from('subjects')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw toAppError(error);
}

export async function softDeleteSubject(id: UUID): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase
    .from('subjects')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw toAppError(error);
}

export async function listChapters(subjectId: UUID): Promise<Chapter[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('chapters')
    .select('*')
    .eq('subject_id', subjectId)
    .is('deleted_at', null)
    .order('order_index');
  if (error) throw toAppError(error);
  return (data ?? []).map(mapChapter);
}

export async function createChapter(subjectId: UUID, userId: UUID, name: string, orderIndex: number): Promise<Chapter> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('chapters')
    .insert({ subject_id: subjectId, user_id: userId, name, order_index: orderIndex })
    .select()
    .single();
  if (error) throw toAppError(error);
  return mapChapter(data);
}

export async function reorderChapters(chapterIds: UUID[]): Promise<void> {
  const supabase = getSupabase();
  const updates = chapterIds.map((id, i) => ({ id, order_index: i }));
  const { error } = await supabase.from('chapters').upsert(updates, { onConflict: 'id' });
  if (error) throw toAppError(error);
}

export async function deleteChapter(id: UUID): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase
    .from('chapters')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw toAppError(error);
}

function mapSubject(row: Record<string, unknown>): Subject {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    name: row.name as string,
    color: row.color as string,
    difficulty: (row.difficulty as number | undefined) ?? 5,
    relationship: (row.relationship as Subject['relationship'] | undefined) ?? 'neutral',
    comment: (row.comment as string | null | undefined) ?? null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    deletedAt: (row.deleted_at as string | null) ?? null,
  };
}

function mapChapter(row: Record<string, unknown>): Chapter {
  return {
    id: row.id as string,
    subjectId: row.subject_id as string,
    userId: row.user_id as string,
    name: row.name as string,
    orderIndex: row.order_index as number,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    deletedAt: (row.deleted_at as string | null) ?? null,
  };
}

import { getSupabase } from '@/infrastructure/supabase';
import { invokeEdgeFunction } from '@/infrastructure/edge-functions';
import { toAppError } from '@/core/errors';
import { prioritizeErrors, registerValidationOnError } from '@/domain';
import type { ErrorRecord, UUID } from '@/types/models';

export async function listErrors(userId: UUID, filter?: { subjectId?: UUID }): Promise<ErrorRecord[]> {
  const supabase = getSupabase();
  let query = supabase
    .from('error_records')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(500);
  if (filter?.subjectId) query = query.eq('subject_id', filter.subjectId);
  const { data, error } = await query;
  if (error) throw toAppError(error);
  return prioritizeErrors((data ?? []).map(mapError)) as ErrorRecord[];
}

function mapError(row: Record<string, unknown>): ErrorRecord {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    subjectId: (row.subject_id as string | null) ?? null,
    lessonId: (row.lesson_id as string | null) ?? null,
    conceptId: (row.concept_id as string | null) ?? null,
    questionId: (row.question_id as string | null) ?? null,
    type: row.type as ErrorRecord['type'],
    explanation: row.explanation as string,
    resolution: row.resolution as ErrorRecord['resolution'],
    validationsSinceLastAttempt: row.validations_since_last_attempt as number,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    resolvedAt: (row.resolved_at as string | null) ?? null,
  };
}

export async function requestRemediationQuestions(input: {
  errorIds: UUID[];
  count: number;
}): Promise<Array<{ type: string; prompt: string; payload: Record<string, unknown>; conceptId: string | null; explanation: string }>> {
  const result = await invokeEdgeFunction<{ errorIds: string[]; count: number; mode?: string }, { questions: Array<{ type: string; prompt: string; payload: Record<string, unknown>; conceptId: string | null; explanation: string }> }>(
    'generate-exercises',
    { errorIds: input.errorIds, count: input.count, mode: 'remediation' },
  );
  return result.questions;
}

export async function validateErrorConcept(conceptErrorIds: UUID[]): Promise<void> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) throw toAppError(new Error('not authenticated'));
  const { data: rows, error } = await supabase
    .from('error_records')
    .select('*')
    .in('id', conceptErrorIds)
    .eq('user_id', userId)
    .neq('resolution', 'resolved');
  if (error) throw toAppError(error);
  for (const row of rows ?? []) {
    const updated = registerValidationOnError(mapError(row), new Date());
    await supabase
      .from('error_records')
      .update({
        resolution: updated.resolution,
        validations_since_last_attempt: updated.validationsSinceLastAttempt,
        resolved_at: updated.resolution === 'resolved' ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', updated.id);
  }
}

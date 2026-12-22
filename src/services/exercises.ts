import { getSupabase } from '@/infrastructure/supabase';
import { invokeEdgeFunction } from '@/infrastructure/edge-functions';
import { toAppError } from '@/core/errors';
import {
  applyReview,
  newMasteryState,
  classifyError,
  registerValidationOnError,
  relapseError,
  computeXp,
  isDueForReview,
} from '@/domain';
import type { ExerciseType, CorrectionResult } from '@/domain/types';
import type { ExerciseQuestion, UserAnswer, KnowledgeMastery, ErrorRecord, UUID } from '@/types/models';

export async function listQuestionsForActivity(activityId: UUID): Promise<ExerciseQuestion[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('exercise_questions')
    .select('*')
    .eq('activity_id', activityId)
    .order('created_at');
  if (error) throw toAppError(error);
  return (data ?? []).map(mapQuestion);
}

export async function requestGeneratedQuestions(input: {
  activityId: UUID;
  conceptIds: UUID[];
  count: number;
  types: ExerciseType[];
  difficulty: number;
}): Promise<ExerciseQuestion[]> {
  const result = await invokeEdgeFunction<
    { activityId: string; conceptIds: string[]; count: number; types: string[]; difficulty: number },
    { questions: Array<{ type: string; prompt: string; payload: Record<string, unknown>; conceptId: string | null; difficulty: number; explanation: string }> }
  >('generate-exercises', {
    activityId: input.activityId,
    conceptIds: input.conceptIds,
    count: input.count,
    types: input.types,
    difficulty: input.difficulty,
  });
  const supabase = getSupabase();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw toAppError(userError);
  const userId = userData.user?.id;
  if (!userId) throw toAppError(new Error('not authenticated'));
  const rows = result.questions.map((q) => ({
    activity_id: input.activityId,
    user_id: userId,
    concept_id: q.conceptId,
    type: q.type,
    prompt: q.prompt,
    payload: q.payload,
    difficulty: q.difficulty,
    explanation: q.explanation,
  }));
  if (rows.length === 0) return [];
  const { data, error } = await supabase.from('exercise_questions').insert(rows).select('*');
  if (error) throw toAppError(error);
  return (data ?? []).map(mapQuestion);
}

export interface RecordAnswerInput {
  question: ExerciseQuestion;
  answer: unknown;
  correction: CorrectionResult;
  aided: boolean;
  responseTimeMs: number;
}

export interface RecordAnswerResult {
  answerId: UUID;
  mastery: KnowledgeMastery | null;
  errorRecorded: ErrorRecord | null;
  xpGained: number;
}

export async function recordAnswer(input: RecordAnswerInput): Promise<RecordAnswerResult> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) throw toAppError(new Error('not authenticated'));

  const { data: answerRow, error: answerError } = await supabase
    .from('user_answers')
    .insert({
      question_id: input.question.id,
      user_id: userId,
      answer: input.answer as never,
      score: input.correction.score,
      verdict: input.correction.verdict,
      aided: input.aided,
      response_time_ms: input.responseTimeMs,
      feedback: {
        matched: input.correction.matched,
        missing: input.correction.missing,
        explanation: input.correction.explanation,
      } as never,
    })
    .select('id')
    .single();
  if (answerError) throw toAppError(answerError);

  let mastery: KnowledgeMastery | null = null;
  let errorRecorded: ErrorRecord | null = null;
  const xpGained = computeXp({
    kind: 'activity_completed',
    multiplier: input.correction.score,
  });

  if (input.question.conceptId) {
    const { data: existing } = await supabase
      .from('knowledge_mastery')
      .select('*')
      .eq('user_id', userId)
      .eq('concept_id', input.question.conceptId)
      .maybeSingle();

    const currentState = existing
      ? { ...newMasteryState(), ...(existing.state as object) }
      : newMasteryState();
    const quality = Math.max(input.correction.score, 0);
    const nextState = applyReview({
      state: currentState,
      quality,
      aided: input.aided,
      now: new Date(),
    });

    const errorCount =
      ((existing?.error_count as number | undefined) ?? 0) +
      (input.correction.verdict === 'incorrect' ? 1 : 0);

    const { data: masteryRow, error: masteryError } = await supabase
      .from('knowledge_mastery')
      .upsert({
        user_id: userId,
        concept_id: input.question.conceptId,
        state: nextState,
        error_count: errorCount,
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();
    if (masteryError) throw toAppError(masteryError);
    mastery = {
      conceptId: masteryRow.concept_id as string,
      userId,
      state: nextState,
      errorCount,
      updatedAt: masteryRow.updated_at as string,
    };

    const { data: reviewRow } = await supabase
      .from('review_schedules')
      .upsert({
        user_id: userId,
        concept_id: input.question.conceptId,
        due_at: nextState.nextReviewAt ?? new Date().toISOString(),
        stability: nextState.stability,
        last_reviewed_at: nextState.lastReviewedAt,
        done: false,
      })
      .select()
      .single();

    if (input.correction.verdict === 'incorrect') {
      const { data: prevErrors } = await supabase
        .from('error_records')
        .select('*')
        .eq('user_id', userId)
        .eq('concept_id', input.question.conceptId)
        .neq('resolution', 'resolved');
      const previousCount = prevErrors?.length ?? 0;
      const errorType = classifyError({
        responseTimeMs: input.responseTimeMs,
        partial: input.correction.score,
        previousErrorsOnConcept: previousCount,
        exerciseType: input.question.type,
      });
      const { data: errorRow, error: errorInsertError } = await supabase
        .from('error_records')
        .insert({
          user_id: userId,
          concept_id: input.question.conceptId,
          question_id: input.question.id,
          type: errorType,
          explanation: input.correction.explanation,
          resolution: 'unresolved',
          validations_since_last_attempt: 0,
        })
        .select()
        .single();
      if (errorInsertError) throw toAppError(errorInsertError);
      errorRecorded = mapErrorRecord(errorRow);
    } else if (input.correction.verdict === 'correct' && !input.aided && errorRecorded === null) {
      const { data: openErrors } = await supabase
        .from('error_records')
        .select('*')
        .eq('user_id', userId)
        .eq('concept_id', input.question.conceptId)
        .neq('resolution', 'resolved');
      for (const e of openErrors ?? []) {
        const updated = registerValidationOnError(mapErrorRecord(e), new Date());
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
    void reviewRow;
  }

  const { error: xpError } = await supabase.rpc('add_xp', { amount: xpGained });
  if (xpError) throw toAppError(xpError);

  return { answerId: answerRow.id as string, mastery, errorRecorded, xpGained };
}

export async function getDueReviews(userId: UUID): Promise<Array<{ conceptId: UUID; dueAt: string }>> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('review_schedules')
    .select('concept_id, due_at')
    .eq('user_id', userId)
    .eq('done', false)
    .lte('due_at', new Date().toISOString());
  if (error) throw toAppError(error);
  return (data ?? []).map((r) => ({ conceptId: r.concept_id as string, dueAt: r.due_at as string }));
}

export function mapQuestion(row: Record<string, unknown>): ExerciseQuestion {
  return {
    id: row.id as string,
    activityId: (row.activity_id as string | null) ?? null,
    pathId: (row.path_id as string | null) ?? null,
    userId: row.user_id as string,
    conceptId: (row.concept_id as string | null) ?? null,
    type: row.type as ExerciseType,
    prompt: row.prompt as string,
    payload: (row.payload as Record<string, unknown>) ?? {},
    difficulty: row.difficulty as number,
    explanation: (row.explanation as string) ?? '',
    createdAt: row.created_at as string,
  };
}

export function mapErrorRecord(row: Record<string, unknown>): ErrorRecord {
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

export { relapseError, isDueForReview };
export type { UserAnswer };

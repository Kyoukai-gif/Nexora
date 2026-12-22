import { getSupabase } from '@/infrastructure/supabase';
import { toAppError } from '@/core/errors';
import { estimateGrade, levelFromXp, type MasteryDatum } from '@/domain';
import type { UUID, KnowledgeMastery, StudySession, Profile } from '@/types/models';

export async function listMastery(userId: UUID): Promise<KnowledgeMastery[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('knowledge_mastery')
    .select('*')
    .eq('user_id', userId);
  if (error) throw toAppError(error);
  return (data ?? []).map((row) => ({
    conceptId: row.concept_id as string,
    userId: row.user_id as string,
    state: row.state as KnowledgeMastery['state'],
    errorCount: row.error_count as number,
    updatedAt: row.updated_at as string,
  }));
}

export async function listSessions(userId: UUID, limitDays = 30): Promise<StudySession[]> {
  const supabase = getSupabase();
  const since = new Date(Date.now() - limitDays * 86_400_000).toISOString();
  const { data, error } = await supabase
    .from('study_sessions')
    .select('*')
    .eq('user_id', userId)
    .gte('started_at', since)
    .order('started_at');
  if (error) throw toAppError(error);
  return (data ?? []).map((row) => ({
    id: row.id as string,
    userId: row.user_id as string,
    pathId: (row.path_id as string | null) ?? null,
    assessmentId: (row.assessment_id as string | null) ?? null,
    startedAt: row.started_at as string,
    endedAt: (row.ended_at as string | null) ?? null,
    durationMs: row.duration_ms as number,
    activitiesCompleted: row.activities_completed as number,
    questionsAnswered: row.questions_answered as number,
    correctCount: row.correct_count as number,
  }));
}

export async function getProfile(userId: UUID): Promise<Profile | null> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw toAppError(error);
  if (!data) return null;
  return {
    id: data.id as string,
    email: data.email as string,
    displayName: data.display_name as string,
    avatarUrl: (data.avatar_url as string | null) ?? null,
    schoolLevel: (data.school_level as string | null) ?? null,
    dailyGoalActivities: data.daily_goal_activities as number,
    totalXp: data.total_xp as number,
    streakDays: data.streak_days as number,
    lastActiveDate: (data.last_active_date as string | null) ?? null,
    birthYear: (data.birth_year as number | null) ?? null,
    onboardingAnswers: (data.onboarding_answers as Record<string, unknown> | undefined) ?? {},
    createdAt: data.created_at as string,
    updatedAt: data.updated_at as string,
  };
}

export async function updateProfile(userId: UUID, patch: Partial<Pick<Profile, 'displayName' | 'schoolLevel' | 'dailyGoalActivities' | 'birthYear'>>): Promise<void> {
  const supabase = getSupabase();
  const values: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.displayName !== undefined) values.display_name = patch.displayName;
  if (patch.schoolLevel !== undefined) values.school_level = patch.schoolLevel;
  if (patch.dailyGoalActivities !== undefined) values.daily_goal_activities = patch.dailyGoalActivities;
  if (patch.birthYear !== undefined) values.birth_year = patch.birthYear;
  const { error } = await supabase.from('profiles').update(values).eq('id', userId);
  if (error) throw toAppError(error);
}

export interface AssessmentAnalytics {
  masteryByConcept: MasteryDatum[];
  grade: ReturnType<typeof estimateGrade>;
  accuracy: number;
  totalMinutes: number;
  sessions: number;
  level: ReturnType<typeof levelFromXp>;
}

export async function getAssessmentAnalytics(
  userId: UUID,
  conceptIds: UUID[],
  conceptWeights: Record<string, number>,
  totalXp: number,
): Promise<AssessmentAnalytics> {
  const mastery = await listMastery(userId);
  const filtered = mastery.filter((m) => conceptIds.includes(m.conceptId));
  const data: MasteryDatum[] = filtered.map((m) => ({
    conceptId: m.conceptId,
    weight: conceptWeights[m.conceptId] ?? 1,
    masteryScore: m.state.score,
    attempts: m.state.attempts,
    lastReviewedAt: m.state.lastReviewedAt,
    errorCount: m.errorCount,
  }));
  const sessions = await listSessions(userId);
  const relevantSessions = sessions.filter(
    (s) => s.questionsAnswered > 0,
  );
  const questionsAnswered = relevantSessions.reduce((a, s) => a + s.questionsAnswered, 0);
  const correctCount = relevantSessions.reduce((a, s) => a + s.correctCount, 0);
  return {
    masteryByConcept: data,
    grade: estimateGrade(data),
    accuracy: questionsAnswered === 0 ? 0 : correctCount / questionsAnswered,
    totalMinutes: Math.round(relevantSessions.reduce((a, s) => a + s.durationMs, 0) / 60_000),
    sessions: relevantSessions.length,
    level: levelFromXp(totalXp),
  };
}

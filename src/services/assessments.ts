import { getSupabase } from '@/infrastructure/supabase';
import { toAppError } from '@/core/errors';
import type { Assessment, UUID } from '@/types/models';

export async function listAssessments(userId: UUID): Promise<Assessment[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('assessments')
    .select('*')
    .eq('user_id', userId)
    .in('status', ['draft', 'active', 'done'])
    .order('assessment_date');
  if (error) throw toAppError(error);
  return (data ?? []).map(mapAssessment);
}

export async function listAssessmentsForSubject(subjectId: UUID): Promise<Assessment[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('assessments')
    .select('*')
    .eq('subject_id', subjectId)
    .order('assessment_date', { ascending: false });
  if (error) throw toAppError(error);
  return (data ?? []).map(mapAssessment);
}

export interface CreateAssessmentInput {
  userId: UUID;
  subjectId: UUID;
  title: string;
  assessmentDate: string;
  targetGrade: number;
  difficulty: number;
  masteryTarget: Assessment['masteryTarget'];
  dailyMinutes: number;
  sessionMinutes: number;
  availableDays: string[];
  restDays: string[];
  notes: string[];
  lessonIds: UUID[];
  chapterIds: UUID[];
}

export async function createAssessment(input: CreateAssessmentInput): Promise<Assessment> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('assessments')
    .insert({
      user_id: input.userId,
      subject_id: input.subjectId,
      title: input.title,
      assessment_date: input.assessmentDate,
      target_grade: input.targetGrade,
      difficulty: input.difficulty,
      mastery_target: input.masteryTarget,
      daily_minutes: input.dailyMinutes,
      session_minutes: input.sessionMinutes,
      available_days: input.availableDays,
      rest_days: input.restDays,
      notes: input.notes,
      status: 'active',
    })
    .select()
    .single();
  if (error) throw toAppError(error);

  const rows = input.lessonIds.map((lessonId, i) => ({
    assessment_id: data.id as string,
    lesson_id: lessonId,
    chapter_id: input.chapterIds[i] ?? input.chapterIds[0] ?? '',
  }));
  if (rows.length > 0) {
    const { error: linkError } = await supabase.from('assessment_lessons').insert(rows);
    if (linkError) throw toAppError(linkError);
  }
  return mapAssessment(data);
}

export async function deleteAssessment(id: UUID): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase
    .from('assessments')
    .update({ status: 'archived', updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw toAppError(error);
}

export function mapAssessment(row: Record<string, unknown>): Assessment {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    subjectId: row.subject_id as string,
    title: row.title as string,
    assessmentDate: row.assessment_date as string,
    targetGrade: row.target_grade as number,
    difficulty: (row.difficulty as number | undefined) ?? 5,
    masteryTarget: row.mastery_target as Assessment['masteryTarget'],
    dailyMinutes: row.daily_minutes as number,
    sessionMinutes: row.session_minutes as number,
    availableDays: (row.available_days as string[]) ?? [],
    restDays: (row.rest_days as string[]) ?? [],
    notes: (row.notes as string[]) ?? [],
    status: row.status as Assessment['status'],
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

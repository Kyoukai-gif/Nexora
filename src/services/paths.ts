import { getSupabase } from '@/infrastructure/supabase';
import { invokeEdgeFunction } from '@/infrastructure/edge-functions';
import { toAppError } from '@/core/errors';
import { buildSchedule, buildModules, unlockNext, pathProgress, type SchedulableConcept, type TimeBudget, type PathActivity } from '@/domain';
import type { LearningPath, LearningActivityRow, LearningModuleRow, UUID } from '@/types/models';
import { cachedQuery } from './cache';

export async function listPaths(userId: UUID): Promise<LearningPath[]> {
  return cachedQuery(`paths:${userId}`, async () => {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from('learning_paths')
      .select('*')
      .eq('user_id', userId)
      .in('status', ['active', 'completed'])
      .order('created_at', { ascending: false });
    if (error) throw toAppError(error);
    return (data ?? []).map((row) => ({
      id: row.id as string,
      userId: row.user_id as string,
      assessmentId: row.assessment_id as string,
      status: row.status as LearningPath['status'],
      plan: row.plan as LearningPath['plan'],
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
    }));
  });
}

export async function getActivity(activityId: UUID): Promise<LearningActivityRow | null> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('learning_activities')
    .select('*')
    .eq('id', activityId)
    .maybeSingle();
  if (error) throw toAppError(error);
  if (!data) return null;
  return {
    id: data.id as string,
    moduleId: data.module_id as string,
    pathId: data.path_id as string,
    kind: data.kind as LearningActivityRow['kind'],
    title: data.title as string,
    conceptIds: (data.concept_ids as string[]) ?? [],
    status: data.status as LearningActivityRow['status'],
    masteryGateScore: data.mastery_gate_score as number,
    bestScore: data.best_score as number,
    orderIndex: data.order_index as number,
    startedAt: (data.started_at as string | null) ?? null,
    completedAt: (data.completed_at as string | null) ?? null,
  };
}

export async function listActivities(pathId: UUID): Promise<LearningActivityRow[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('learning_activities')
    .select('*')
    .eq('path_id', pathId)
    .order('order_index');
  if (error) throw toAppError(error);
  return (data ?? []).map((row) => ({
    id: row.id as string,
    moduleId: row.module_id as string,
    pathId: row.path_id as string,
    kind: row.kind as LearningActivityRow['kind'],
    title: row.title as string,
    conceptIds: (row.concept_ids as string[]) ?? [],
    status: row.status as LearningActivityRow['status'],
    masteryGateScore: row.mastery_gate_score as number,
    bestScore: row.best_score as number,
    orderIndex: row.order_index as number,
    startedAt: (row.started_at as string | null) ?? null,
    completedAt: (row.completed_at as string | null) ?? null,
  }));
}

export async function listModules(pathId: UUID): Promise<LearningModuleRow[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('learning_modules')
    .select('*')
    .eq('path_id', pathId)
    .order('order_index');
  if (error) throw toAppError(error);
  return (data ?? []).map((row) => ({
    id: row.id as string,
    pathId: row.path_id as string,
    phase: row.phase as LearningModuleRow['phase'],
    title: row.title as string,
    orderIndex: row.order_index as number,
  }));
}

export async function generatePath(input: {
  userId: UUID;
  assessmentId: UUID;
  concepts: SchedulableConcept[];
  budget: TimeBudget;
  hasDocuments: boolean;
}): Promise<LearningPath> {
  const plan = buildSchedule(input.concepts, input.budget);
  const supabase = getSupabase();
  const lessonIds = input.concepts.map((concept) => concept.conceptId);
  let conceptIds: string[] = [];
  if (lessonIds.length > 0) {
    const { data: knowledgeRows, error: knowledgeError } = await supabase
      .from('extracted_knowledge')
      .select('id')
      .in('lesson_id', lessonIds);
    if (knowledgeError) throw toAppError(knowledgeError);
    conceptIds = (knowledgeRows ?? []).map((row) => row.id as string);
  }
  const { data, error } = await supabase
    .from('learning_paths')
    .insert({
      user_id: input.userId,
      assessment_id: input.assessmentId,
      status: 'active',
      plan,
    })
    .select()
    .single();
  if (error) throw toAppError(error);

  const modules = buildModules(input.concepts.length, input.hasDocuments);
  for (const mod of modules) {
    const { data: moduleRow, error: moduleError } = await supabase
      .from('learning_modules')
      .insert({ path_id: data.id as string, phase: mod.phase, title: mod.title, order_index: mod.orderIndex })
      .select()
      .single();
    if (moduleError) throw toAppError(moduleError);
    const activities = mod.activities.map((a, i) => ({
      module_id: moduleRow.id as string,
      path_id: data.id as string,
      kind: a.kind,
      title: a.title,
      concept_ids: conceptIds,
      status: a.status,
      mastery_gate_score: a.masteryGateScore,
      best_score: 0,
      order_index: i,
    }));
    const { error: actError } = await supabase.from('learning_activities').insert(activities);
    if (actError) throw toAppError(actError);
  }

  let generationWarning: string | null = null;
  try {
    const generation = await invokeEdgeFunction<{ pathId: string }, { status: string }>('generate-path-exercises', {
      pathId: data.id as string,
    });
    if (generation.status !== 'done') {
      generationWarning = 'Le parcours est enregistré, mais aucun exercice n’a pu être pré-généré. Ajoute du contenu analysé puis réessaie depuis une activité.';
    }
  } catch {
    generationWarning = 'Le parcours est enregistré, mais la pré-génération des exercices a échoué. Tu pourras les générer depuis une activité.';
  }
  const finalPlan = generationWarning && !plan.warning ? { ...plan, warning: generationWarning } : plan;
  if (generationWarning) {
    const { error: planError } = await supabase
      .from('learning_paths')
      .update({ plan: finalPlan, updated_at: new Date().toISOString() })
      .eq('id', data.id as string);
    if (planError) throw toAppError(planError);
  }

  return {
    id: data.id as string,
    userId: data.user_id as string,
    assessmentId: data.assessment_id as string,
    status: data.status as LearningPath['status'],
    plan: finalPlan,
    createdAt: data.created_at as string,
    updatedAt: data.updated_at as string,
  };
}

export async function updateActivityStatus(
  activity: LearningActivityRow,
  all: LearningActivityRow[],
  bestScore: number,
): Promise<void> {
  const supabase = getSupabase();
  const merged: PathActivity = { ...activity, bestScore };
  const updates = unlockNext(merged, all);
  for (const u of updates) {
    const { error } = await supabase
      .from('learning_activities')
      .update({
        status: u.status,
        best_score: u.id === activity.id ? bestScore : undefined,
        completed_at: u.status === 'completed' || u.status === 'mastered' ? new Date().toISOString() : undefined,
        started_at: activity.startedAt ?? (u.status === 'in_progress' ? new Date().toISOString() : undefined),
      })
      .eq('id', u.id);
    if (error) throw toAppError(error);
  }
}

export function computePathProgress(activities: LearningActivityRow[]) {
  return pathProgress(
    activities.map((a) => ({
      id: a.id,
      moduleId: a.moduleId,
      kind: a.kind,
      title: a.title,
      conceptIds: a.conceptIds,
      status: a.status,
      masteryGateScore: a.masteryGateScore,
      bestScore: a.bestScore,
      orderIndex: a.orderIndex,
    })),
  );
}

export async function archivePath(id: UUID): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase
    .from('learning_paths')
    .update({ status: 'archived', updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw toAppError(error);
}

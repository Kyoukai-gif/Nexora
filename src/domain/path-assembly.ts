import type { ActivityKind, ActivityStatus, LearningPhase } from './types';

export interface PathActivity {
  id: string;
  moduleId: string;
  kind: ActivityKind;
  title: string;
  conceptIds: string[];
  status: ActivityStatus;
  masteryGateScore: number;
  bestScore: number;
  orderIndex: number;
}

export interface PathModule {
  id: string;
  phase: LearningPhase;
  title: string;
  activities: PathActivity[];
  orderIndex: number;
}

const PHASE_ORDER: LearningPhase[] = ['understand', 'learn', 'practice', 'consolidate', 'simulate'];

const PHASE_TITLES: Record<LearningPhase, string> = {
  understand: 'Comprendre',
  learn: 'Apprendre',
  practice: "S'entraîner",
  consolidate: 'Consolider',
  simulate: 'Simuler',
};

const PHASE_ACTIVITIES: Record<LearningPhase, ActivityKind[]> = {
  understand: ['guided_reading', 'comprehension_questions'],
  learn: ['memorization', 'flashcards', 'written_recall'],
  practice: ['open_questions', 'application_exercise', 'document_analysis'],
  consolidate: ['targeted_review', 'delayed_recall'],
  simulate: ['mock_exam', 'final_validation'],
};

export function activitiesForPhase(phase: LearningPhase, opts: { smallContent: boolean; hasDocuments: boolean }): ActivityKind[] {
  let kinds = PHASE_ACTIVITIES[phase];
  if (opts.smallContent) {
    if (phase === 'understand') kinds = ['guided_reading'];
    if (phase === 'practice') kinds = ['open_questions', 'application_exercise'];
  }
  if (!opts.hasDocuments && phase === 'practice') {
    kinds = kinds.filter((k) => k !== 'document_analysis');
  }
  return kinds;
}

export function buildModules(conceptCount: number, hasDocuments: boolean): PathModule[] {
  const smallContent = conceptCount <= 3;
  return PHASE_ORDER.map((phase, idx) => ({
    id: `module-${phase}`,
    phase,
    title: PHASE_TITLES[phase],
    orderIndex: idx,
    activities: activitiesForPhase(phase, { smallContent, hasDocuments }).map((kind, i) => ({
      id: `activity-${phase}-${i}`,
      moduleId: `module-${phase}`,
      kind,
      title: activityTitle(kind),
      conceptIds: [],
      status: (idx === 0 && i === 0 ? 'available' : 'locked') as ActivityStatus,
      masteryGateScore: 65,
      bestScore: 0,
      orderIndex: i,
    })),
  }));
}

export function activityTitle(kind: ActivityKind): string {
  const titles: Record<ActivityKind, string> = {
    guided_reading: 'Lecture guidée',
    comprehension_questions: 'Questions de compréhension',
    memorization: 'Mémorisation active',
    flashcards: 'Cartes de mémorisation',
    written_recall: 'Restitution écrite',
    open_questions: 'Questions ouvertes',
    application_exercise: "Exercices d'application",
    document_analysis: 'Analyse de document',
    targeted_review: 'Révision ciblée',
    delayed_recall: 'Rappel différé',
    mock_exam: 'Contrôle blanc',
    final_validation: 'Validation finale',
  };
  return titles[kind];
}

export function unlockNext(current: PathActivity, all: PathActivity[]): Array<{ id: string; status: ActivityStatus }> {
  const passed = current.bestScore >= current.masteryGateScore;
  const updates: Array<{ id: string; status: ActivityStatus }> = [
    { id: current.id, status: passed ? 'mastered' : 'completed' },
  ];
  if (passed) {
    const idx = all.findIndex((a) => a.id === current.id);
    const next = all[idx + 1];
    if (next && next.status === 'locked') updates.push({ id: next.id, status: 'available' });
  }
  return updates;
}

export function pathProgress(activities: PathActivity[]): {
  completedRatio: number;
  masteredRatio: number;
  nextActivityId: string | null;
} {
  const total = activities.length || 1;
  const completed = activities.filter((a) => a.status === 'completed' || a.status === 'mastered').length;
  const mastered = activities.filter((a) => a.status === 'mastered').length;
  const next = activities.find((a) => a.status === 'available' || a.status === 'in_progress');
  return {
    completedRatio: completed / total,
    masteredRatio: mastered / total,
    nextActivityId: next?.id ?? null,
  };
}

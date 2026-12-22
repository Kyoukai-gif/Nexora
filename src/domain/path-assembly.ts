import type { ActivityKind, ActivityStatus, LearningPhase } from './types';
import { NOVIA_LEARNING_PHASES } from './types';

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

const PHASE_ORDER: LearningPhase[] = [...NOVIA_LEARNING_PHASES];

const PHASE_TITLES: Record<LearningPhase, string> = {
  understand: 'Comprendre',
  learn: 'Apprentissage',
  practice: "S'exercer",
  deepen: 'Approfondissement',
  bilan: 'Bilan de connaissances',
  mock_exam: 'Contrôle blanc',
  consolidate: 'Bilan de connaissances',
  simulate: 'Contrôle blanc',
};

const PHASE_DESCRIPTIONS: Record<LearningPhase, string> = {
  understand: 'Comprendre les notions essentielles du cours.',
  learn: 'Mémoriser et restituer les notions avec des exercices variés.',
  practice: 'S’exercer avec des questions progressives et corrigées.',
  deepen: 'Analyser les mécanismes, nuances et raisonnements complexes.',
  bilan: 'Évaluer la maîtrise avec un bilan complet.',
  mock_exam: 'Se préparer avec un contrôle blanc corrigé.',
  consolidate: 'Évaluer la maîtrise avec un bilan complet.',
  simulate: 'Se préparer avec un contrôle blanc corrigé.',
};

const PHASE_ACTIVITIES: Record<LearningPhase, ActivityKind[]> = {
  understand: ['concept_explanation', 'visual_explanation', 'narrated_explanation', 'guided_reading', 'synthesis'],
  learn: ['memorization', 'flashcards', 'written_recall', 'spaced_recall', 'mastery_check'],
  practice: ['open_questions', 'application_exercise', 'document_analysis', 'timed_practice'],
  deepen: ['mechanism_analysis', 'deepening_exercise', 'reasoning_exercise', 'targeted_review'],
  bilan: ['intermediate_questions', 'application_situations', 'knowledge_assessment'],
  mock_exam: ['mock_exam'],
  consolidate: ['targeted_review', 'delayed_recall'],
  simulate: ['mock_exam', 'final_validation'],
};

export function phaseTitle(phase: LearningPhase): string {
  return PHASE_TITLES[phase];
}

export function phaseDescription(phase: LearningPhase): string {
  return PHASE_DESCRIPTIONS[phase];
}

export function activitiesForPhase(
  phase: LearningPhase,
  opts: { smallContent: boolean; hasDocuments: boolean },
): ActivityKind[] {
  let kinds = PHASE_ACTIVITIES[phase];
  if (opts.smallContent) {
    if (phase === 'understand') kinds = ['concept_explanation', 'synthesis'];
    if (phase === 'practice') kinds = ['open_questions', 'application_exercise'];
    if (phase === 'deepen') kinds = ['deepening_exercise'];
    if (phase === 'bilan') kinds = ['knowledge_assessment'];
  }
  if (!opts.hasDocuments && phase === 'practice') {
    kinds = kinds.filter((kind) => kind !== 'document_analysis');
  }
  if (phase === 'mock_exam') kinds = ['mock_exam'];
  return kinds;
}

export function buildModules(conceptCount: number, hasDocuments: boolean): PathModule[] {
  const smallContent = conceptCount <= 3;
  return PHASE_ORDER.map((phase, phaseIndex) => ({
    id: `module-${phase}`,
    phase,
    title: PHASE_TITLES[phase],
    orderIndex: phaseIndex,
    activities: activitiesForPhase(phase, { smallContent, hasDocuments }).map((kind, activityIndex) => ({
      id: `activity-${phase}-${activityIndex}`,
      moduleId: `module-${phase}`,
      kind,
      title: activityTitle(kind),
      conceptIds: [],
      status: (phaseIndex === 0 && activityIndex === 0 ? 'available' : 'locked') as ActivityStatus,
      masteryGateScore: 65,
      bestScore: 0,
      orderIndex: activityIndex,
    })),
  }));
}

export function activityTitle(kind: ActivityKind): string {
  const titles: Record<ActivityKind, string> = {
    guided_reading: 'Lecture guidée',
    concept_explanation: 'Explication animée',
    visual_explanation: 'Explication visuelle',
    narrated_explanation: 'Explication narrée',
    synthesis: 'Synthèse du cours',
    comprehension_questions: 'Questions de compréhension',
    memorization: 'Mémorisation active',
    flashcards: 'Cartes de mémorisation',
    written_recall: 'Restitution écrite',
    spaced_recall: 'Rappel espacé',
    mastery_check: 'Validation de mémorisation',
    open_questions: 'Questions ouvertes',
    application_exercise: "Exercices d'application",
    document_analysis: 'Analyse de document',
    timed_practice: 'Entraînement chronométré',
    targeted_review: 'Révision ciblée',
    delayed_recall: 'Rappel différé',
    mechanism_analysis: 'Analyse des mécanismes',
    deepening_exercise: "Exercices d'approfondissement",
    reasoning_exercise: 'Raisonnements complexes',
    intermediate_questions: 'Questions intermédiaires',
    application_situations: 'Situations d’application',
    knowledge_assessment: 'Bilan des connaissances',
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
    const index = all.findIndex((activity) => activity.id === current.id);
    const next = all[index + 1];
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
  const completed = activities.filter((activity) => activity.status === 'completed' || activity.status === 'mastered').length;
  const mastered = activities.filter((activity) => activity.status === 'mastered').length;
  const next = activities.find((activity) => activity.status === 'available' || activity.status === 'in_progress');
  return {
    completedRatio: completed / total,
    masteredRatio: mastered / total,
    nextActivityId: next?.id ?? null,
  };
}

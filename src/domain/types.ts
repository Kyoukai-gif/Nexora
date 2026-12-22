export type MasteryLevel = 'not_started' | 'discovered' | 'fragile' | 'in_progress' | 'acquired' | 'mastered';

export type ExerciseType =
  | 'mcq_single'
  | 'mcq_multiple'
  | 'open_question'
  | 'short_answer'
  | 'cloze'
  | 'matching'
  | 'chronological_order'
  | 'logical_order'
  | 'flashcard'
  | 'reformulation'
  | 'free_recall'
  | 'diagram_identification'
  | 'document_analysis'
  | 'math_demonstration'
  | 'problem_solving'
  | 'true_false_justified'
  | 'oral_explanation'
  | 'progressive_exercise';

export type ActivityKind =
  | 'guided_reading'
  | 'concept_explanation'
  | 'visual_explanation'
  | 'narrated_explanation'
  | 'synthesis'
  | 'comprehension_questions'
  | 'memorization'
  | 'flashcards'
  | 'written_recall'
  | 'spaced_recall'
  | 'mastery_check'
  | 'open_questions'
  | 'application_exercise'
  | 'document_analysis'
  | 'timed_practice'
  | 'targeted_review'
  | 'delayed_recall'
  | 'mechanism_analysis'
  | 'deepening_exercise'
  | 'reasoning_exercise'
  | 'intermediate_questions'
  | 'application_situations'
  | 'knowledge_assessment'
  | 'mock_exam'
  | 'final_validation';

export type LearningPhase =
  | 'understand'
  | 'learn'
  | 'practice'
  | 'deepen'
  | 'bilan'
  | 'mock_exam'
  | 'consolidate'
  | 'simulate';

export const NOVIA_LEARNING_PHASES = [
  'understand',
  'learn',
  'practice',
  'deepen',
  'bilan',
  'mock_exam',
] as const;

export type ActivityStatus = 'locked' | 'available' | 'in_progress' | 'completed' | 'mastered';

export type ErrorType =
  | 'knowledge'
  | 'memorization'
  | 'comprehension'
  | 'reasoning'
  | 'inattention'
  | 'methodological';

export type ErrorResolution = 'unresolved' | 'in_progress' | 'candidate_resolved' | 'resolved';

export interface ConceptRef {
  id: string;
  label: string;
  lessonId: string;
  chapterId: string;
  weight: number;
  difficulty: number;
  prerequisites: string[];
}

export interface AttemptRecord {
  conceptId: string;
  correct: boolean;
  partial: number;
  aided: boolean;
  at: string;
  responseTimeMs: number;
}

export interface MasteryState {
  level: MasteryLevel;
  score: number;
  attempts: number;
  unaidedCorrectStreak: number;
  lastReviewedAt: string | null;
  nextReviewAt: string | null;
  stability: number;
  difficulty: number;
}

export interface TimeBudget {
  availableDays: string[];
  restDays: string[];
  dailyMinutes: number;
  sessionMinutes: number;
  startDate: string;
  assessmentDate: string;
}

export interface SchedulableConcept {
  conceptId: string;
  label: string;
  weight: number;
  difficulty: number;
  estimatedMinutes: number;
  masteryScore: number;
  prerequisites: string[];
}

export interface PlannedBlock {
  date: string;
  order: number;
  conceptIds: string[];
  kind: ActivityKind;
  estimatedMinutes: number;
}

export interface ScheduleResult {
  blocks: PlannedBlock[];
  coverage: number;
  uncovered: string[];
  warning: string | null;
}

export interface CorrectionResult {
  score: number;
  verdict: 'correct' | 'partial' | 'incorrect';
  matched: string[];
  missing: string[];
  explanation: string;
  conceptId: string | null;
}

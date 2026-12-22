import type { ExerciseType, ActivityKind, LearningPhase, ActivityStatus, ErrorType, ErrorResolution, MasteryState } from '@/domain/types';

export type UUID = string;

export interface Profile {
  id: UUID;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  schoolLevel: string | null;
  dailyGoalActivities: number;
  totalXp: number;
  streakDays: number;
  lastActiveDate: string | null;
  birthYear: number | null;
  onboardingAnswers: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface Subject {
  id: UUID;
  userId: UUID;
  name: string;
  color: string;
  difficulty: number;
  relationship: 'loved' | 'neutral' | 'difficult';
  comment: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Chapter {
  id: UUID;
  subjectId: UUID;
  userId: UUID;
  name: string;
  orderIndex: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Lesson {
  id: UUID;
  chapterId: UUID;
  userId: UUID;
  title: string;
  orderIndex: number;
  difficulty: number;
  estimatedMinutes: number;
  objectives: string[];
  prerequisites: string[];
  aiAnalysisStatus: 'pending' | 'processing' | 'done' | 'failed';
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface LessonDocument {
  id: UUID;
  lessonId: UUID;
  userId: UUID;
  storagePath: string;
  kind: 'photo' | 'pdf' | 'other';
  pageCount: number;
  originalText: string | null;
  createdAt: string;
}

export interface KnowledgeUnit {
  id: UUID;
  lessonId: UUID;
  userId: UUID;
  label: string;
  content: string;
  unitType: 'definition' | 'concept' | 'date' | 'formula' | 'fact' | 'process';
  weight: number;
  difficulty: number;
  prerequisites: UUID[];
  isExternalComplement: boolean;
  sourceDocumentId: UUID | null;
  confidence: number;
  version: number;
  createdAt: string;
}

export interface Assessment {
  id: UUID;
  userId: UUID;
  subjectId: UUID;
  title: string;
  assessmentDate: string;
  targetGrade: number;
  difficulty: number;
  masteryTarget: 'discover' | 'understand' | 'apply' | 'master';
  dailyMinutes: number;
  sessionMinutes: number;
  availableDays: string[];
  restDays: string[];
  notes: string[];
  status: 'draft' | 'active' | 'done' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface AssessmentLesson {
  assessmentId: UUID;
  lessonId: UUID;
  chapterId: UUID;
}

export interface LearningPath {
  id: UUID;
  userId: UUID;
  assessmentId: UUID;
  status: 'active' | 'completed' | 'archived';
  plan: {
    blocks: Array<{
      date: string;
      order: number;
      conceptIds: string[];
      kind: ActivityKind;
      estimatedMinutes: number;
    }>;
    coverage: number;
    warning: string | null;
  };
  createdAt: string;
  updatedAt: string;
}

export interface LearningModuleRow {
  id: UUID;
  pathId: UUID;
  phase: LearningPhase;
  title: string;
  orderIndex: number;
}

export interface LearningActivityRow {
  id: UUID;
  moduleId: UUID;
  pathId: UUID;
  kind: ActivityKind;
  title: string;
  conceptIds: UUID[];
  status: ActivityStatus;
  masteryGateScore: number;
  bestScore: number;
  orderIndex: number;
  startedAt: string | null;
  completedAt: string | null;
}

export interface ExerciseQuestion {
  id: UUID;
  activityId: UUID | null;
  pathId: UUID | null;
  userId: UUID;
  conceptId: UUID | null;
  type: ExerciseType;
  prompt: string;
  payload: Record<string, unknown>;
  difficulty: number;
  explanation: string;
  createdAt: string;
}

export interface UserAnswer {
  id: UUID;
  questionId: UUID;
  userId: UUID;
  answer: unknown;
  score: number;
  verdict: 'correct' | 'partial' | 'incorrect';
  aided: boolean;
  responseTimeMs: number;
  feedback: Record<string, unknown> | null;
  createdAt: string;
}

export interface KnowledgeMastery {
  conceptId: UUID;
  userId: UUID;
  state: MasteryState;
  errorCount: number;
  updatedAt: string;
}

export interface ErrorRecord {
  id: UUID;
  userId: UUID;
  subjectId: UUID | null;
  lessonId: UUID | null;
  conceptId: UUID | null;
  questionId: UUID | null;
  type: ErrorType;
  explanation: string;
  resolution: ErrorResolution;
  validationsSinceLastAttempt: number;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

export interface ReviewScheduleRow {
  id: UUID;
  userId: UUID;
  conceptId: UUID;
  dueAt: string;
  stability: number;
  lastReviewedAt: string | null;
  done: boolean;
}

export interface StudySession {
  id: UUID;
  userId: UUID;
  pathId: UUID | null;
  assessmentId: UUID | null;
  startedAt: string;
  endedAt: string | null;
  durationMs: number;
  activitiesCompleted: number;
  questionsAnswered: number;
  correctCount: number;
}

export interface UserAchievement {
  id: UUID;
  userId: UUID;
  achievementKey: string;
  unlockedAt: string;
}

export interface Subscription {
  id: UUID;
  userId: UUID;
  plan: 'free' | 'pro' | 'premium';
  status: 'active' | 'expired' | 'pending';
  provider: 'none' | 'revenuecat' | 'manual';
  currentPeriodEnd: string | null;
  updatedAt: string;
}

export interface NotificationPreference {
  userId: UUID;
  sessionReminder: boolean;
  spacedReview: boolean;
  pathResume: boolean;
  assessmentApproaching: boolean;
  achievementUnlocked: boolean;
  stageUnlocked: boolean;
  reminderHour: number;
}

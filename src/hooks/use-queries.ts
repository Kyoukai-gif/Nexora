import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as subjectsService from '@/services/subjects';
import * as lessonsService from '@/services/lessons';
import * as assessmentsService from '@/services/assessments';
import * as pathsService from '@/services/paths';
import * as mistakesService from '@/services/mistakes';
import * as statsService from '@/services/stats';
import * as profileService from '@/services/profile';
import type { UUID } from '@/types/models';
import type { SchedulableConcept, TimeBudget } from '@/domain/types';

export const queryKeys = {
  subjects: (userId: UUID) => ['subjects', userId],
  chapters: (subjectId: UUID) => ['chapters', subjectId],
  lessons: (chapterId: UUID) => ['lessons', chapterId],
  subjectLessons: (subjectId: UUID) => ['subject-lessons', subjectId],
  lesson: (lessonId: UUID) => ['lesson', lessonId],
  documents: (lessonId: UUID) => ['documents', lessonId],
  knowledge: (lessonId: UUID) => ['knowledge', lessonId],
  assessments: (userId: UUID) => ['assessments', userId],
  subjectAssessments: (subjectId: UUID) => ['assessments', 'subject', subjectId],
  paths: (userId: UUID) => ['paths', userId],
  activities: (pathId: UUID) => ['activities', pathId],
  modules: (pathId: UUID) => ['modules', pathId],
  mistakes: (userId: UUID) => ['mistakes', userId],
  profile: (userId: UUID) => ['profile', userId],
  subscription: (userId: UUID) => ['subscription', userId],
  notifPrefs: (userId: UUID) => ['notif-prefs', userId],
  achievements: (userId: UUID) => ['achievements', userId],
};

export function useSubjects(userId: UUID | null) {
  return useQuery({
    queryKey: queryKeys.subjects(userId ?? ''),
    queryFn: () => subjectsService.listSubjects(userId!),
    enabled: !!userId,
  });
}

export function useChapters(subjectId: UUID) {
  return useQuery({
    queryKey: queryKeys.chapters(subjectId),
    queryFn: () => subjectsService.listChapters(subjectId),
  });
}

export function useLessons(chapterId: UUID) {
  return useQuery({
    queryKey: queryKeys.lessons(chapterId),
    queryFn: () => lessonsService.listLessons(chapterId),
  });
}

export function useSubjectLessons(subjectId: UUID) {
  return useQuery({
    queryKey: queryKeys.subjectLessons(subjectId),
    queryFn: () => lessonsService.listLessonsForSubject(subjectId),
    enabled: !!subjectId,
  });
}

export function useLesson(lessonId: UUID) {
  return useQuery({
    queryKey: queryKeys.lesson(lessonId),
    queryFn: () => lessonsService.getLesson(lessonId),
    enabled: !!lessonId,
  });
}

export function useDocuments(lessonId: UUID) {
  return useQuery({
    queryKey: queryKeys.documents(lessonId),
    queryFn: () => lessonsService.listDocuments(lessonId),
  });
}

export function useKnowledge(lessonId: UUID) {
  return useQuery({
    queryKey: queryKeys.knowledge(lessonId),
    queryFn: () => lessonsService.listKnowledge(lessonId),
  });
}

export function useAssessments(userId: UUID | null) {
  return useQuery({
    queryKey: queryKeys.assessments(userId ?? ''),
    queryFn: () => assessmentsService.listAssessments(userId!),
    enabled: !!userId,
  });
}

export function useSubjectAssessments(subjectId: UUID) {
  return useQuery({
    queryKey: queryKeys.subjectAssessments(subjectId),
    queryFn: () => assessmentsService.listAssessmentsForSubject(subjectId),
  });
}

export function usePaths(userId: UUID | null) {
  return useQuery({
    queryKey: queryKeys.paths(userId ?? ''),
    queryFn: () => pathsService.listPaths(userId!),
    enabled: !!userId,
  });
}

export function useActivities(pathId: UUID) {
  return useQuery({
    queryKey: queryKeys.activities(pathId),
    queryFn: () => pathsService.listActivities(pathId),
  });
}

export function useModules(pathId: UUID) {
  return useQuery({
    queryKey: queryKeys.modules(pathId),
    queryFn: () => pathsService.listModules(pathId),
    enabled: !!pathId,
  });
}

export function useMistakes(userId: UUID | null) {
  return useQuery({
    queryKey: queryKeys.mistakes(userId ?? ''),
    queryFn: () => mistakesService.listErrors(userId!),
    enabled: !!userId,
  });
}

export function useProfile(userId: UUID | null) {
  return useQuery({
    queryKey: queryKeys.profile(userId ?? ''),
    queryFn: () => statsService.getProfile(userId!),
    enabled: !!userId,
  });
}

export function useSubscription(userId: UUID | null) {
  return useQuery({
    queryKey: queryKeys.subscription(userId ?? ''),
    queryFn: () => profileService.getSubscription(userId!),
    enabled: !!userId,
  });
}

export function useAchievements(userId: UUID | null) {
  return useQuery({
    queryKey: queryKeys.achievements(userId ?? ''),
    queryFn: () => profileService.listAchievements(userId!),
    enabled: !!userId,
  });
}

export function useInvalidate() {
  const qc = useQueryClient();
  return (keys: unknown[][]) => keys.forEach((k) => qc.invalidateQueries({ queryKey: k }));
}

export type GeneratePathInput = {
  userId: UUID;
  assessmentId: UUID;
  concepts: SchedulableConcept[];
  budget: TimeBudget;
  hasDocuments: boolean;
};

export function useGeneratePath() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: GeneratePathInput) => pathsService.generatePath(input),
    onSuccess: () => invalidate([['paths']]),
  });
}

export function useCreateSubject(userId: UUID) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: {
      name: string;
      color: string;
      difficulty: number;
      relationship: 'loved' | 'neutral' | 'difficult';
      comment: string;
    }) => subjectsService.createSubject(userId, input.name, input.color, input),
    onSuccess: () => invalidate([queryKeys.subjects(userId)]),
  });
}

export function useCreateChapter(subjectId: UUID, userId: UUID) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ name, orderIndex }: { name: string; orderIndex: number }) =>
      subjectsService.createChapter(subjectId, userId, name, orderIndex),
    onSuccess: () => invalidate([queryKeys.chapters(subjectId)]),
  });
}

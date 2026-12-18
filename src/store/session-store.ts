import { create } from 'zustand';
import type { UUID } from '@/types/models';

interface SessionState {
  activityId: UUID | null;
  pathId: UUID | null;
  startedAt: number | null;
  questionsAnswered: number;
  correctCount: number;
  begin: (activityId: UUID, pathId: UUID | null) => void;
  recordAnswerResult: (correct: boolean) => void;
  end: () => void;
}

export const useSessionStore = create<SessionState>((set) => ({
  activityId: null,
  pathId: null,
  startedAt: null,
  questionsAnswered: 0,
  correctCount: 0,
  begin: (activityId, pathId) =>
    set({ activityId, pathId, startedAt: Date.now(), questionsAnswered: 0, correctCount: 0 }),
  recordAnswerResult: (correct) =>
    set((s) => ({
      questionsAnswered: s.questionsAnswered + 1,
      correctCount: s.correctCount + (correct ? 1 : 0),
    })),
  end: () => set({ activityId: null, pathId: null, startedAt: null, questionsAnswered: 0, correctCount: 0 }),
}));

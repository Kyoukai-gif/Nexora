import type { MasteryLevel, MasteryState } from './types';

const REQUEST_RETENTION = 0.9;
const MIN_STABILITY = 0.5;
const MAX_STABILITY = 365;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function newMasteryState(difficulty = 5): MasteryState {
  return {
    level: 'not_started',
    score: 0,
    attempts: 0,
    unaidedCorrectStreak: 0,
    lastReviewedAt: null,
    nextReviewAt: null,
    stability: 0,
    difficulty: clamp(difficulty, 1, 10),
  };
}

export function initialIntervalDays(state: MasteryState, quality: number): number {
  const q = clamp(quality, 0, 1);
  const base = 1 + q * 2;
  const d = clamp(state.difficulty, 1, 10);
  return clamp(base * (11 - d) / 6, 0.5, 7);
}

export function nextStability(state: MasteryState, quality: number, aided: boolean): number {
  const q = clamp(quality, 0, 1);
  if (state.stability < MIN_STABILITY) {
    return clamp(initialIntervalDays(state, q), MIN_STABILITY, MAX_STABILITY);
  }
  if (q >= 0.6 && !aided) {
    const bonus = 1 + (1 - clamp(state.difficulty, 1, 10) / 10) * 0.5;
    return clamp(state.stability * (1 + q * 2 * bonus), MIN_STABILITY, MAX_STABILITY);
  }
  return clamp(state.stability * (q >= 0.6 ? 1.1 : 0.35), MIN_STABILITY, MAX_STABILITY);
}

export function retrievability(state: MasteryState, now: Date): number {
  if (!state.lastReviewedAt || state.stability <= 0) return 0;
  const elapsedDays = (now.getTime() - new Date(state.lastReviewedAt).getTime()) / 86_400_000;
  return Math.exp(-elapsedDays / state.stability);
}

export function nextReviewDate(state: MasteryState, now: Date): Date {
  const intervalDays = Math.max(state.stability, MIN_STABILITY);
  const target = new Date(now);
  target.setDate(target.getDate() + Math.max(1, Math.round(intervalDays)));
  target.setHours(20, 0, 0, 0);
  return target;
}

export interface ReviewOutcomeInput {
  state: MasteryState;
  quality: number;
  aided: boolean;
  now: Date;
}

export function applyReview({ state, quality, aided, now }: ReviewOutcomeInput): MasteryState {
  const q = clamp(quality, 0, 1);
  const stability = nextStability(state, q, aided);
  const score = clamp(state.score * 0.55 + q * 45 * (aided ? 0.5 : 1), 0, 100);
  const streak = q >= 0.6 && !aided ? state.unaidedCorrectStreak + 1 : 0;
  const next: MasteryState = {
    ...state,
    score,
    attempts: state.attempts + 1,
    unaidedCorrectStreak: streak,
    stability,
    difficulty: clamp(state.difficulty + (q >= 0.8 ? -0.1 : q < 0.4 ? 0.15 : 0), 1, 10),
    lastReviewedAt: now.toISOString(),
  };
  next.level = masteryLevel(next, aided);
  next.nextReviewAt = nextReviewDate(next, now).toISOString();
  return next;
}

export function masteryLevel(state: MasteryState, aided: boolean): MasteryLevel {
  if (state.score <= 0) return 'not_started';
  if (state.score < 25) return 'discovered';
  if (state.score < 45) return 'fragile';
  if (state.score < 65) return 'in_progress';
  if (state.score < 85 || state.unaidedCorrectStreak < 2) return 'acquired';
  return 'mastered';
}

export function isDueForReview(state: MasteryState, now: Date): boolean {
  if (!state.nextReviewAt) return false;
  return new Date(state.nextReviewAt).getTime() <= now.getTime();
}

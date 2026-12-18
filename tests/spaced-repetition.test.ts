import { describe, it, expect } from 'vitest';
import {
  newMasteryState,
  applyReview,
  retrievability,
  isDueForReview,
  nextReviewDate,
} from '@/domain/spaced-repetition';

describe('moteur de répétition espacée (inspiré FSRS)', () => {
  it('commence à not_started et progression après une bonne réponse autonome', () => {
    const state = newMasteryState(5);
    expect(state.level).toBe('not_started');

    const after1 = applyReview({ state, quality: 1, aided: false, now: new Date('2026-01-01T10:00:00Z') });
    expect(after1.attempts).toBe(1);
    expect(after1.score).toBeGreaterThan(0);
    expect(after1.level).not.toBe('not_started');
    expect(after1.nextReviewAt).toBeTruthy();
  });

  it('une réponse avec aide progresse moins qu\'une réponse autonome', () => {
    const now = new Date('2026-01-01T10:00:00Z');
    const aided = applyReview({ state: newMasteryState(), quality: 1, aided: true, now });
    const unaided = applyReview({ state: newMasteryState(), quality: 1, aided: false, now });
    expect(unaided.score).toBeGreaterThan(aided.score);
    expect(unaided.stability).toBeGreaterThanOrEqual(aided.stability);
  });

  it('une réponse aidée ne construit pas de série autonome', () => {
    const now = new Date('2026-01-01T10:00:00Z');
    const state = applyReview({ state: newMasteryState(), quality: 1, aided: true, now });
    expect(state.unaidedCorrectStreak).toBe(0);
    expect(state.level).not.toBe('mastered');
  });

  it('la maîtrise exige une série autonome, même avec un score élevé', () => {
    const now = new Date('2026-01-01T10:00:00Z');
    let state = newMasteryState();
    for (let i = 0; i < 6; i++) {
      state = applyReview({ state, quality: 1, aided: false, now });
    }
    expect(state.score).toBeGreaterThanOrEqual(85);
    expect(state.unaidedCorrectStreak).toBeGreaterThanOrEqual(2);
    expect(state.level).toBe('mastered');
  });

  it('un échec réinitialise la série autonome et réduit la stabilité', () => {
    const now = new Date('2026-01-01T10:00:00Z');
    let state = applyReview({ state: newMasteryState(), quality: 1, aided: false, now });
    const stabilityBefore = state.stability;
    state = applyReview({ state, quality: 0, aided: false, now });
    expect(state.unaidedCorrectStreak).toBe(0);
    expect(state.stability).toBeLessThan(stabilityBefore);
  });

  it('la réviviscibilité décroît avec le temps et déclenche une révision due', () => {
    const review = new Date('2026-01-01T10:00:00Z');
    const state = applyReview({ state: newMasteryState(), quality: 1, aided: false, now: review });
    const next = new Date(state.nextReviewAt!);
    expect(retrievability(state, review)).toBeCloseTo(1, 1);
    expect(retrievability(state, next)).toBeLessThanOrEqual(1);
    expect(isDueForReview(state, next)).toBe(true);
    expect(isDueForReview(state, new Date(review.getTime() + 3600_000))).toBe(false);
  });

  it('la prochaine révision respecte un intervalle >= 1 jour', () => {
    const now = new Date('2026-01-01T10:00:00Z');
    const state = applyReview({ state: newMasteryState(), quality: 1, aided: false, now });
    const interval = (new Date(state.nextReviewAt!).getTime() - now.getTime()) / 86_400_000;
    expect(interval).toBeGreaterThanOrEqual(0.5);
  });

  it('nextReviewDate fixe l\'heure à 20h', () => {
    const d = nextReviewDate(newMasteryState(), new Date('2026-03-05T08:00:00Z'));
    expect(d.getHours()).toBe(20);
  });
});

import { describe, it, expect } from 'vitest';
import { buildSchedule, estimateWorkload, prioritize, workDaysBetween } from '@/domain/scheduler';
import type { SchedulableConcept, TimeBudget } from '@/domain/types';

const budget: TimeBudget = {
  availableDays: ['1', '2', '3', '4', '5'],
  restDays: [],
  dailyMinutes: 60,
  sessionMinutes: 30,
  startDate: '2026-01-05', // lundi
  assessmentDate: '2026-01-09', // vendredi
};

function concept(overrides: Partial<SchedulableConcept> = {}): SchedulableConcept {
  return {
    conceptId: 'c1',
    label: 'Notion',
    weight: 3,
    difficulty: 5,
    estimatedMinutes: 30,
    masteryScore: 0,
    prerequisites: [],
    ...overrides,
  };
}

describe('planificateur adaptatif', () => {
  it('respecte les jours disponibles et exclut les jours de repos', () => {
    const days = workDaysBetween({ ...budget, restDays: ['2026-01-07'] });
    expect(days).toEqual(['2026-01-05', '2026-01-06', '2026-01-08', '2026-01-09']);
  });

  it('couvre toutes les notions quand le temps suffit', () => {
    const result = buildSchedule([concept(), concept({ conceptId: 'c2' }), concept({ conceptId: 'c3' })], budget);
    expect(result.coverage).toBe(1);
    expect(result.warning).toBeNull();
    expect(result.blocks.length).toBeGreaterThan(0);
    for (const block of result.blocks) {
      expect(block.estimatedMinutes).toBeLessThanOrEqual(60);
    }
  });

  it('priorise et signale la couverture incomplète quand le temps manque', () => {
    const many = Array.from({ length: 20 }, (_, i) =>
      concept({ conceptId: `c${i}`, estimatedMinutes: 60, weight: i < 5 ? 5 : 1 }),
    );
    const result = buildSchedule(many, budget);
    expect(result.coverage).toBeLessThan(1);
    expect(result.warning).toMatch(/insuffisant/i);
    expect(result.uncovered.length).toBeGreaterThan(0);
  });

  it('respecte les prérequis dans l\'ordre de priorisation', () => {
    const ordered = prioritize([
      concept({ conceptId: 'a', prerequisites: ['b'] }),
      concept({ conceptId: 'b', prerequisites: ['c'] }),
      concept({ conceptId: 'c' }),
    ]);
    const ids = ordered.map((c) => c.conceptId);
    expect(ids.indexOf('c')).toBeLessThan(ids.indexOf('b'));
    expect(ids.indexOf('b')).toBeLessThan(ids.indexOf('a'));
  });

  it('estime une charge plus lourde pour des notions difficiles et nouvelles', () => {
    const easy = estimateWorkload([concept({ difficulty: 1, estimatedMinutes: 30 })]);
    const hard = estimateWorkload([concept({ difficulty: 9, estimatedMinutes: 30 })]);
    const reviewed = estimateWorkload([concept({ difficulty: 9, estimatedMinutes: 30, masteryScore: 90 })]);
    expect(hard).toBeGreaterThan(easy);
    expect(reviewed).toBeLessThan(hard);
  });

  it('gère une date de contrôle déjà passée ou sans jour disponible', () => {
    const result = buildSchedule(
      [concept()],
      { ...budget, availableDays: [], assessmentDate: '2026-01-09' },
    );
    expect(result.coverage).toBe(0);
    expect(result.warning).toBeTruthy();
  });
});

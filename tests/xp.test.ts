import { describe, it, expect } from 'vitest';
import { computeXp, levelFromXp, dailyGoalProgress, XP_RULES } from '@/domain/xp';

describe('système d\'XP', () => {
  it('attribue plus d\'XP pour une notion maîtrisée que pour une activité', () => {
    expect(XP_RULES.concept_mastered).toBeGreaterThan(XP_RULES.activity_completed);
    expect(computeXp({ kind: 'concept_mastered' })).toBe(40);
  });

  it('applique un multiplicateur borné positif', () => {
    expect(computeXp({ kind: 'activity_completed', multiplier: 2 })).toBe(30);
    expect(computeXp({ kind: 'activity_completed', multiplier: 0 })).toBe(0);
  });

  it('progresse en niveaux avec une barre cohérente', () => {
    const l1 = levelFromXp(0);
    expect(l1.level).toBe(1);
    expect(l1.intoLevel).toBe(0);
    expect(l1.forNextLevel).toBe(100);

    const l5 = levelFromXp(1500);
    expect(l5.level).toBeGreaterThan(3);
    expect(l5.intoLevel).toBeGreaterThanOrEqual(0);
    expect(l5.intoLevel).toBeLessThan(l5.forNextLevel);
  });

  it('n\'accepte pas d\'XP négative', () => {
    expect(levelFromXp(-500).level).toBe(1);
  });

  it('objectif quotidien : ratio borné, série à risque si rien fait', () => {
    const half = dailyGoalProgress({ goalActivities: 4, doneActivities: 2, streak: 3 });
    expect(half.ratio).toBeCloseTo(0.5);
    expect(half.complete).toBe(false);
    expect(half.streakAtRisk).toBe(true);

    const done = dailyGoalProgress({ goalActivities: 2, doneActivities: 5, streak: 4 });
    expect(done.ratio).toBe(1);
    expect(done.complete).toBe(true);
    expect(done.streakAtRisk).toBe(false);

    expect(dailyGoalProgress({ goalActivities: 0, doneActivities: 0, streak: 0 }).ratio).toBe(1);
  });
});

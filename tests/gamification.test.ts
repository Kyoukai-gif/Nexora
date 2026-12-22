import { describe, expect, it } from 'vitest';
import { BADGE_DEFINITIONS, RANK_NAMES, RANK_XP_STEP, rankFromXp } from '@/domain/gamification';

describe('gamification Novia', () => {
  it('propose 30 rangs sans jamais faire perdre de rang', () => {
    expect(RANK_NAMES).toHaveLength(30);
    expect(rankFromXp(0).level).toBe(1);
    expect(rankFromXp(RANK_XP_STEP).level).toBe(2);
    expect(rankFromXp(RANK_XP_STEP * 20).level).toBe(21);
    expect(rankFromXp(RANK_XP_STEP * 100).level).toBe(30);
    expect(rankFromXp(RANK_XP_STEP * 100).nextMinimumXp).toBeNull();
  });

  it('calcule la progression vers le rang suivant', () => {
    const rank = rankFromXp(RANK_XP_STEP + RANK_XP_STEP / 2);
    expect(rank.level).toBe(2);
    expect(rank.progress).toBe(0.5);
    expect(rank.nextMinimumXp).toBe(RANK_XP_STEP * 2);
  });

  it('définit des badges uniques avec une condition explicite', () => {
    expect(new Set(BADGE_DEFINITIONS.map((badge) => badge.key)).size).toBe(BADGE_DEFINITIONS.length);
    expect(BADGE_DEFINITIONS.every((badge) => badge.condition.length > 0)).toBe(true);
  });
});

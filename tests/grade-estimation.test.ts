import { describe, it, expect } from 'vitest';
import { estimateGrade, type MasteryDatum } from '@/domain/grade-estimation';

function datum(overrides: Partial<MasteryDatum> = {}): MasteryDatum {
  return {
    conceptId: 'c1',
    weight: 1,
    masteryScore: 80,
    attempts: 5,
    lastReviewedAt: new Date().toISOString(),
    errorCount: 0,
    ...overrides,
  };
}

describe('estimation de note', () => {
  it('retourne zéro avec confiance basse sans données', () => {
    const r = estimateGrade([]);
    expect(r.estimate).toBe(0);
    expect(r.confidence).toBe('low');
    expect(r.factors.length).toBeGreaterThan(0);
  });

  it('produit une estimation pondérée bornée à [0, 20]', () => {
    const r = estimateGrade([
      datum({ masteryScore: 100, weight: 3 }),
      datum({ conceptId: 'c2', masteryScore: 50, weight: 1 }),
    ]);
    expect(r.estimate).toBeGreaterThan(0);
    expect(r.estimate).toBeLessThanOrEqual(20);
    expect(r.intervalLow).toBeLessThanOrEqual(r.estimate);
    expect(r.intervalHigh).toBeLessThanOrEqual(20);
    expect(r.intervalLow).toBeGreaterThanOrEqual(0);
  });

  it('identifie les notions fragiles', () => {
    const r = estimateGrade([datum({ conceptId: 'weak', masteryScore: 30 }), datum({ conceptId: 'ok', masteryScore: 90 })]);
    expect(r.fragileConcepts).toContain('weak');
    expect(r.fragileConcepts).not.toContain('ok');
  });

  it('baisse la confiance quand peu de notions ont été tentées', () => {
    const low = estimateGrade([datum({ attempts: 1 })]);
    const high = estimateGrade([datum({ attempts: 6 }), datum({ conceptId: 'c2', attempts: 5 })]);
    expect(low.confidence).toBe('low');
    expect(high.confidence).toBe('high');
  });

  it('largit l\'intervalle quand des notions sont périmées ou erronées', () => {
    const fresh = estimateGrade([datum()]);
    const stale = estimateGrade([
      datum({ lastReviewedAt: new Date(Date.now() - 30 * 86_400_000).toISOString(), errorCount: 2 }),
    ]);
    const widthFresh = fresh.intervalHigh - fresh.intervalLow;
    const widthStale = stale.intervalHigh - stale.intervalLow;
    expect(widthStale).toBeGreaterThan(widthFresh);
  });

  it('l\'estimation n\'est jamais une garantie (facteurs toujours présents)', () => {
    const r = estimateGrade([datum({ masteryScore: 100, attempts: 10 })]);
    expect(r.factors.length).toBeGreaterThan(0);
  });
});

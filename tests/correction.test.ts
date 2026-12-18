import { describe, it, expect } from 'vitest';
import {
  scoreExactMatch,
  scoreKeywords,
  scoreCloze,
  scoreMcqMultiple,
  scoreOrdering,
  scoreMatching,
} from '@/domain/correction';

describe('moteur de correction', () => {
  it('scoreExactMatch ignore la casse et les accents', () => {
    expect(scoreExactMatch(['Goulag'], 'goulag').verdict).toBe('correct');
    expect(scoreExactMatch(['DéStalinisation'], 'destalinisation').verdict).toBe('correct');
    expect(scoreExactMatch(['Plan quinquennal'], 'plan décennal').verdict).toBe('incorrect');
  });

  it('scoreKeywords distingue correct, partiel et incorrect', () => {
    const r1 = scoreKeywords(['planification centralisée', 'collectivisation', 'terreur'], 'La planification centralisée et la collectivisation caractérisent cette période.');
    expect(r1.verdict).toBe('partial');
    expect(r1.score).toBeCloseTo(2 / 3);
    expect(r1.missing).toEqual(['terreur']);

    const rFull = scoreKeywords(['collectivisation', 'terreur'], 'La collectivisation et la terreur stalinienne.');
    expect(rFull.verdict).toBe('correct');
    expect(rFull.missing).toEqual([]);

    const r2 = scoreKeywords(['collectivisation', 'terreur'], 'La collectivisation a été violente.');
    expect(r2.verdict).toBe('partial');

    const r3 = scoreKeywords(['collectivisation'], 'Rien à voir avec le sujet.');
    expect(r3.verdict).toBe('incorrect');
    expect(r3.score).toBe(0);
  });

  it('scoreCloze note chaque trou indépendamment', () => {
    const r = scoreCloze(
      [{ accepted: ['1936'] }, { accepted: ['goulag', 'Goulag'] }],
      ['1936', 'prison'],
    );
    expect(r.perBlank).toEqual([1, 0]);
    expect(r.score).toBeCloseTo(0.5);
  });

  it('scoreMcqMultiple pénalise les faux positifs', () => {
    const all = scoreMcqMultiple([0, 2], [0, 2]);
    expect(all.score).toBe(1);

    const partial = scoreMcqMultiple([0, 2], [0]);
    expect(partial.verdict).toBe('partial');
    expect(partial.score).toBeCloseTo(0.5);

    const noFalsePositive = scoreMcqMultiple([0, 2], [0]);
    expect(noFalsePositive.score).toBeCloseTo(0.5);

    const falsePositive = scoreMcqMultiple([0, 2], [0, 1]);
    expect(falsePositive.score).toBe(0);
    expect(falsePositive.verdict).toBe('incorrect');

    const wrong = scoreMcqMultiple([0, 2], [1, 3]);
    expect(wrong.score).toBe(0);
    expect(wrong.verdict).toBe('incorrect');
  });

  it('scoreOrdering combine positions exactes et adjacences', () => {
    const perfect = scoreOrdering(['a', 'b', 'c', 'd'], ['a', 'b', 'c', 'd']);
    expect(perfect.score).toBe(1);

    const partial = scoreOrdering(['a', 'b', 'c', 'd'], ['a', 'b', 'd', 'c']);
    expect(partial.verdict).toBe('partial');
    expect(partial.score).toBeGreaterThan(0.4);
    expect(partial.score).toBeLessThan(1);

    const reversed = scoreOrdering(['a', 'b', 'c'], ['c', 'b', 'a']);
    expect(reversed.score).toBeLessThan(0.5);

    expect(scoreOrdering(['a'], []).verdict).toBe('incorrect');
  });

  it('scoreMatching compte les paires correctement associées', () => {
    const pairs = [
      { left: 'Collectivisation', right: 'Kolkhozes' },
      { left: 'Planification', right: 'Gosplan' },
      { left: 'Répression', right: 'NKVD' },
    ];
    expect(scoreMatching(pairs, { Collectivisation: 'Kolkhozes', Planification: 'Gosplan', Répression: 'NKVD' }).verdict).toBe('correct');
    const partial = scoreMatching(pairs, { Collectivisation: 'Kolkhozes', Planification: 'NKVD', Répression: 'Gosplan' });
    expect(partial.score).toBeCloseTo(1 / 3);
    expect(partial.verdict).toBe('partial');
  });
});

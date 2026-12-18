import type { CorrectionResult } from './types';

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenSet(s: string): Set<string> {
  const n = normalize(s);
  if (!n) return new Set();
  return new Set(n.split(' '));
}

export function scoreExactMatch(expected: string[], given: string): CorrectionResult {
  const g = normalize(given);
  const matched = expected.find((e) => normalize(e) === g);
  return {
    score: matched ? 1 : 0,
    verdict: matched ? 'correct' : 'incorrect',
    matched: matched ? [matched] : [],
    missing: matched ? [] : expected,
    explanation: matched
      ? 'Réponse exacte.'
      : `Réponse attendue : ${expected.join(' / ')}`,
    conceptId: null,
  };
}

export function scoreKeywords(expectedKeywords: string[], given: string, passThreshold = 0.7): CorrectionResult {
  const g = tokenSet(given);
  const matched: string[] = [];
  const missing: string[] = [];
  for (const kw of expectedKeywords) {
    const kws = tokenSet(kw);
    let hit = false;
    for (const k of kws) {
      if (g.has(k)) {
        hit = true;
        break;
      }
      for (const token of g) {
        if (token.length >= 4 && k.startsWith(token.slice(0, Math.max(4, token.length - 2)))) {
          hit = true;
          break;
        }
      }
      if (hit) break;
    }
    (hit ? matched : missing).push(kw);
  }
  const score = expectedKeywords.length === 0 ? 0 : matched.length / expectedKeywords.length;
  const verdict = score >= passThreshold ? 'correct' : score > 0 ? 'partial' : 'incorrect';
  return {
    score,
    verdict,
    matched,
    missing,
    explanation:
      verdict === 'correct'
        ? 'Éléments essentiels présents dans la réponse.'
        : `Éléments manquants : ${missing.join(', ') || '—'}`,
    conceptId: null,
  };
}

export interface ClozeBlank {
  accepted: string[];
}

export function scoreCloze(blanks: ClozeBlank[], given: string[]): { perBlank: number[]; score: number } {
  const perBlank = blanks.map((b, i) => {
    const g = normalize(given[i] ?? '');
    return b.accepted.some((a) => normalize(a) === g) ? 1 : 0;
  });
  const score = blanks.length === 0 ? 0 : perBlank.reduce<number>((a, b) => a + b, 0) / blanks.length;
  return { perBlank, score };
}

export function scoreMcqMultiple(correct: number[], given: number[]): { score: number; verdict: 'correct' | 'partial' | 'incorrect' } {
  const setG = new Set(given);
  const setC = new Set(correct);
  const hits = correct.filter((c) => setG.has(c)).length;
  const falsePositives = given.filter((g) => !setC.has(g)).length;
  const raw = (hits - falsePositives) / Math.max(1, correct.length);
  const score = Math.max(0, Math.min(1, raw));
  const verdict = score >= 0.999 ? 'correct' : score > 0 ? 'partial' : 'incorrect';
  return { score, verdict };
}

export interface OrderedItem {
  id: string;
  label: string;
}

export function scoreOrdering(correctOrder: string[], givenOrder: string[]): { score: number; verdict: 'correct' | 'partial' | 'incorrect' } {
  if (correctOrder.length === 0 || correctOrder.length !== givenOrder.length) {
    return { score: 0, verdict: 'incorrect' };
  }
  let adjacentCorrect = 0;
  for (let i = 0; i < correctOrder.length - 1; i++) {
    const a = correctOrder[i];
    const b = correctOrder[i + 1];
    if (a === undefined || b === undefined) continue;
    const ia = givenOrder.indexOf(a);
    const ib = givenOrder.indexOf(b);
    if (ia !== -1 && ib !== -1 && ib === ia + 1) adjacentCorrect++;
  }
  let positionCorrect = 0;
  for (let i = 0; i < correctOrder.length; i++) {
    if (correctOrder[i] === givenOrder[i]) positionCorrect++;
  }
  const score = (positionCorrect / correctOrder.length) * 0.6 + (adjacentCorrect / Math.max(1, correctOrder.length - 1)) * 0.4;
  const verdict = score >= 0.999 ? 'correct' : score > 0 ? 'partial' : 'incorrect';
  return { score, verdict };
}

export interface MatchingPair {
  left: string;
  right: string;
}

export function scoreMatching(pairs: MatchingPair[], given: Record<string, string>): { score: number; verdict: 'correct' | 'partial' | 'incorrect' } {
  const correctCount = pairs.filter((p) => given[p.left] === p.right).length;
  const score = pairs.length === 0 ? 0 : correctCount / pairs.length;
  const verdict = score >= 0.999 ? 'correct' : score > 0 ? 'partial' : 'incorrect';
  return { score, verdict };
}

export function buildCorrection(
  base: Omit<CorrectionResult, 'explanation'>,
  explanation: string,
): CorrectionResult {
  return { ...base, explanation };
}

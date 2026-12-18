import { describe, it, expect } from 'vitest';
import {
  classifyError,
  registerValidationOnError,
  relapseError,
  prioritizeErrors,
  recurringErrorTypes,
  type ErrorSignal,
} from '@/domain/errors-taxonomy';

function signal(overrides: Partial<ErrorSignal> = {}): ErrorSignal {
  return {
    id: 'e1',
    conceptId: 'c1',
    type: 'knowledge',
    explanation: 'Confusion entre deux dates',
    createdAt: '2026-01-01T10:00:00Z',
    resolution: 'in_progress',
    validationsSinceLastAttempt: 0,
    ...overrides,
  };
}

describe('taxonomie des erreurs', () => {
  it('classe une réponse très partielle en erreur de compréhension', () => {
    expect(classifyError({ responseTimeMs: 10_000, partial: 0.5, previousErrorsOnConcept: 0, exerciseType: 'open_question' })).toBe('comprehension');
  });

  it('classe un QCM rapide en inattention et un lent en mémorisation', () => {
    expect(classifyError({ responseTimeMs: 3_000, partial: 0, previousErrorsOnConcept: 0, exerciseType: 'mcq_single' })).toBe('inattention');
    expect(classifyError({ responseTimeMs: 60_000, partial: 0, previousErrorsOnConcept: 0, exerciseType: 'mcq_single' })).toBe('memorization');
  });

  it('classe les matières scientifiques en erreur de raisonnement', () => {
    expect(classifyError({ responseTimeMs: 10_000, partial: 0, previousErrorsOnConcept: 0, exerciseType: 'problem_solving' })).toBe('reasoning');
    expect(classifyError({ responseTimeMs: 10_000, partial: 0, previousErrorsOnConcept: 0, exerciseType: 'math_demonstration' })).toBe('reasoning');
  });

  it('classe une récurrence en erreur de mémorisation', () => {
    expect(classifyError({ responseTimeMs: 10_000, partial: 0, previousErrorsOnConcept: 3, exerciseType: 'open_question' })).toBe('memorization');
  });

  it('une erreur ne devient candidate qu\'après 1 validation puis résolue après 3', () => {
    const s0 = signal();
    const s1 = registerValidationOnError(s0, new Date());
    expect(s1.resolution).toBe('candidate_resolved');
    const s2 = registerValidationOnError(s1, new Date());
    expect(s2.resolution).toBe('candidate_resolved');
    const s3 = registerValidationOnError(s2, new Date());
    expect(s3.resolution).toBe('resolved');
  });

  it('une erreur résolue reste résolue', () => {
    const s = signal({ resolution: 'resolved', validationsSinceLastAttempt: 3 });
    expect(registerValidationOnError(s, new Date())).toBe(s);
  });

  it('une rechute remet le compteur de validations à zéro', () => {
    const s = signal({ resolution: 'candidate_resolved', validationsSinceLastAttempt: 2 });
    const r = relapseError(s);
    expect(r.resolution).toBe('unresolved');
    expect(r.validationsSinceLastAttempt).toBe(0);
  });

  it('priorise les erreurs non résolues puis par ancienneté', () => {
    const ordered = prioritizeErrors([
      signal({ id: 'resolved', resolution: 'resolved', createdAt: '2026-01-01T10:00:00Z' }),
      signal({ id: 'old', resolution: 'in_progress', createdAt: '2026-01-01T10:00:00Z' }),
      signal({ id: 'new', resolution: 'in_progress', createdAt: '2026-01-03T10:00:00Z' }),
    ]);
    expect(ordered.map((e) => e.id)).toEqual(['old', 'new', 'resolved']);
  });

  it('détecte les types d\'erreurs récurrentes par fréquence', () => {
    const recurring = recurringErrorTypes([
      signal({ type: 'memorization' }),
      signal({ type: 'memorization' }),
      signal({ type: 'inattention' }),
    ]);
    expect(recurring[0]).toEqual({ type: 'memorization', count: 2 });
  });
});

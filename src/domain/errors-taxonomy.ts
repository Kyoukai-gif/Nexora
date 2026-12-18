import type { AttemptRecord, ErrorType, ErrorResolution } from './types';

export interface ErrorSignal {
  id: string;
  conceptId: string | null;
  type: ErrorType;
  explanation: string;
  createdAt: string;
  resolution: ErrorResolution;
  validationsSinceLastAttempt: number;
}

export function classifyError(input: {
  responseTimeMs: number;
  expectedSlowThresholdMs?: number;
  partial: number;
  previousErrorsOnConcept: number;
  exerciseType: string;
}): ErrorType {
  const slow = input.responseTimeMs > (input.expectedSlowThresholdMs ?? 45_000);
  if (input.partial > 0.3) return 'comprehension';
  if (slow && input.previousErrorsOnConcept >= 2) return 'knowledge';
  if (input.exerciseType === 'mcq_single' || input.exerciseType === 'true_false_justified') {
    if (!slow) return 'inattention';
    return 'memorization';
  }
  if (input.exerciseType === 'math_demonstration' || input.exerciseType === 'problem_solving') {
    return 'reasoning';
  }
  if (input.previousErrorsOnConcept >= 2) return 'memorization';
  return 'knowledge';
}

export const RESOLUTION_RULES = {
  validationsRequiredForCandidate: 1,
  validationsRequiredForResolved: 3,
  minDaysBetweenValidations: 1,
} as const;

export function registerValidationOnError(error: ErrorSignal, now: Date): ErrorSignal {
  if (error.resolution === 'resolved') return error;
  const validations = error.validationsSinceLastAttempt + 1;
  const resolution: ErrorResolution =
    validations >= RESOLUTION_RULES.validationsRequiredForResolved
      ? 'resolved'
      : validations >= RESOLUTION_RULES.validationsRequiredForCandidate
        ? 'candidate_resolved'
        : 'in_progress';
  return { ...error, validationsSinceLastAttempt: validations, resolution };
}

export function relapseError(error: ErrorSignal): ErrorSignal {
  return { ...error, resolution: 'unresolved', validationsSinceLastAttempt: 0 };
}

export function prioritizeErrors(errors: ErrorSignal[]): ErrorSignal[] {
  const weight: Record<ErrorResolution, number> = {
    unresolved: 0,
    in_progress: 1,
    candidate_resolved: 2,
    resolved: 3,
  };
  return [...errors].sort((a, b) => {
    if (weight[a.resolution] !== weight[b.resolution]) return weight[a.resolution] - weight[b.resolution];
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });
}

export function recurringErrorTypes(errors: ErrorSignal[]): Array<{ type: ErrorType; count: number }> {
  const counts = new Map<ErrorType, number>();
  for (const e of errors) counts.set(e.type, (counts.get(e.type) ?? 0) + 1);
  return [...counts.entries()]
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count);
}

export function shouldCountAsAutonomous(attempt: AttemptRecord): boolean {
  return !attempt.aided;
}

export type AppErrorCode =
  | 'network'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'validation'
  | 'conflict'
  | 'quota_exceeded'
  | 'ai_unavailable'
  | 'ai_invalid_output'
  | 'storage'
  | 'unknown';

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly userMessage: string;
  readonly cause?: unknown;

  constructor(code: AppErrorCode, userMessage: string, technical?: string, cause?: unknown) {
    super(technical ?? userMessage);
    this.name = 'AppError';
    this.code = code;
    this.userMessage = userMessage;
    this.cause = cause;
  }
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    if (message.includes('fetch') || message.includes('network')) {
      return new AppError('network', 'Connexion impossible. Vérifiez votre réseau.', error.message, error);
    }
    return new AppError('unknown', 'Une erreur inattendue est survenue.', error.message, error);
  }
  return new AppError('unknown', 'Une erreur inattendue est survenue.', String(error), error);
}

export function assertDefined<T>(value: T | null | undefined, message: string): T {
  if (value === null || value === undefined) {
    throw new AppError('not_found', message);
  }
  return value;
}

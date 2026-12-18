import { getSupabase } from './supabase';
import { AppError } from '@/core';

export async function invokeEdgeFunction<TRequest, TResponse>(
  name: string,
  body: TRequest,
): Promise<TResponse> {
  const supabase = getSupabase();
  const { data, error } = await supabase.functions.invoke<TResponse>(name, {
    body: body as unknown as Record<string, unknown>,
  });
  if (error) {
    const code: AppError['code'] = error.message.includes('503') || error.message.includes('timeout')
      ? 'ai_unavailable'
      : 'ai_invalid_output';
    throw new AppError(code, 'Le service IA est momentanément indisponible. Réessayez.', error.message, error);
  }
  if (data === undefined || data === null) {
    throw new AppError('ai_invalid_output', 'Réponse IA invalide.');
  }
  return data;
}

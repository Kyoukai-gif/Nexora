import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { getSupabase } from '@/infrastructure/supabase';
import { toAppError, AppError } from '@/core/errors';
import { clearContentCache } from './cache';

export async function signUp(email: string, password: string, displayName: string): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: displayName } },
  });
  if (error) throw toAppError(error);
}

export async function signIn(email: string, password: string): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw toAppError(error);
}

export async function signInWithProvider(provider: 'google' | 'apple'): Promise<boolean> {
  const supabase = getSupabase();
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined') throw new AppError('unauthorized', 'La connexion OAuth nécessite un navigateur.');
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/` },
    });
    if (error) throw toAppError(error);
    if (!data.url) throw new AppError('unauthorized', 'Le fournisseur de connexion n’a pas renvoyé d’URL valide.');
    window.location.assign(data.url);
    return false;
  }
  const redirectTo = Linking.createURL('/', { scheme: 'novia' });
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw toAppError(error);
  if (!data.url) throw new AppError('unauthorized', 'Le fournisseur de connexion n’a pas renvoyé d’URL valide.');
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type === 'cancel' || result.type === 'dismiss') return false;
  if (result.type !== 'success' || !result.url) {
    throw new AppError('unauthorized', 'La connexion externe a été interrompue.');
  }
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(result.url);
  if (exchangeError) throw toAppError(exchangeError);
  return true;
}

export async function signOut(): Promise<void> {
  try {
    const supabase = getSupabase();
    const { error } = await supabase.auth.signOut();
    if (error) throw toAppError(error);
  } finally {
    await clearContentCache();
  }
}

export async function resetPassword(email: string): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.auth.resetPasswordForEmail(email);
  if (error) throw toAppError(error);
}

export async function changePassword(newPassword: string): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw toAppError(error);
}

export async function deleteAccountData(): Promise<void> {
  const supabase = getSupabase();
  const { data: sessionData } = await supabase.auth.getUser();
  const userId = sessionData.user?.id;
  if (!userId) throw toAppError(new Error('not authenticated'));
  const { error } = await supabase.rpc('delete_my_data');
  if (error) throw toAppError(error);
}

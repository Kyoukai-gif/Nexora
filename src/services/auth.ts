import { getSupabase } from '@/infrastructure/supabase';
import { toAppError } from '@/core/errors';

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

export async function signOut(): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.auth.signOut();
  if (error) throw toAppError(error);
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

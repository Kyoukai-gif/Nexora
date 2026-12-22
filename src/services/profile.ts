import { getSupabase } from '@/infrastructure/supabase';
import { toAppError } from '@/core/errors';
import { uploadFile } from '@/infrastructure/storage';
import type { UUID, Subscription, NotificationPreference, UserAchievement } from '@/types/models';

export async function getSubscription(userId: UUID): Promise<Subscription> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw toAppError(error);
  if (!data) {
    return { id: '', userId, plan: 'free', status: 'active', provider: 'none', currentPeriodEnd: null, updatedAt: new Date().toISOString() };
  }
  return {
    id: data.id as string,
    userId: data.user_id as string,
    plan: data.plan as Subscription['plan'],
    status: data.status as Subscription['status'],
    provider: data.provider as Subscription['provider'],
    currentPeriodEnd: (data.current_period_end as string | null) ?? null,
    updatedAt: data.updated_at as string,
  };
}

export async function getNotificationPreferences(userId: UUID): Promise<NotificationPreference> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('notification_preferences')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw toAppError(error);
  return {
    userId,
    sessionReminder: (data?.session_reminder as boolean | undefined) ?? true,
    spacedReview: (data?.spaced_review as boolean | undefined) ?? true,
    pathResume: (data?.path_resume as boolean | undefined) ?? true,
    assessmentApproaching: (data?.assessment_approaching as boolean | undefined) ?? true,
    achievementUnlocked: (data?.achievement_unlocked as boolean | undefined) ?? true,
    stageUnlocked: (data?.stage_unlocked as boolean | undefined) ?? false,
    reminderHour: (data?.reminder_hour as number | undefined) ?? 19,
  };
}

export async function updateNotificationPreferences(userId: UUID, prefs: NotificationPreference): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.from('notification_preferences').upsert({
    user_id: userId,
    session_reminder: prefs.sessionReminder,
    spaced_review: prefs.spacedReview,
    path_resume: prefs.pathResume,
    assessment_approaching: prefs.assessmentApproaching,
    achievement_unlocked: prefs.achievementUnlocked,
    stage_unlocked: prefs.stageUnlocked,
    reminder_hour: prefs.reminderHour,
  });
  if (error) throw toAppError(error);
}

export async function listAchievements(userId: UUID): Promise<UserAchievement[]> {
  const supabase = getSupabase();
  const { error: syncError } = await supabase.rpc('sync_achievements');
  if (syncError) throw toAppError(syncError);
  const { data, error } = await supabase
    .from('user_achievements')
    .select('*')
    .eq('user_id', userId)
    .order('unlocked_at', { ascending: false });
  if (error) throw toAppError(error);
  return (data ?? []).map((row) => ({
    id: row.id as string,
    userId: row.user_id as string,
    achievementKey: row.achievement_key as string,
    unlockedAt: row.unlocked_at as string,
  }));
}

export async function uploadAvatar(userId: UUID, base64: string, fileName: string): Promise<string> {
  const ext = fileName.includes('.') ? fileName.split('.').pop()! : 'jpg';
  const path = `${userId}/avatar.${ext}`;
  const binary = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  await uploadFile('avatars', path, binary, `image/${ext === 'jpg' ? 'jpeg' : ext}`);
  const supabase = getSupabase();
  const { error } = await supabase
    .from('profiles')
    .update({ avatar_url: path, updated_at: new Date().toISOString() })
    .eq('id', userId);
  if (error) throw toAppError(error);
  return path;
}

export async function addXp(userId: UUID, amount: number): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.rpc('add_xp', { amount });
  if (error) throw toAppError(error);
}

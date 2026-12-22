import { getSupabase } from '@/infrastructure/supabase';
import { toAppError } from '@/core/errors';
import type { UUID } from '@/types/models';

export interface AppNotification {
  id: UUID;
  userId: UUID;
  title: string;
  body: string;
  createdAt: string;
  readAt: string | null;
  entityType: string | null;
  entityId: UUID | null;
}

export async function listNotifications(userId: UUID): Promise<AppNotification[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw toAppError(error);
  return (data ?? []).map((row) => ({
    id: row.id as string,
    userId: row.user_id as string,
    title: row.title as string,
    body: row.body as string,
    createdAt: row.created_at as string,
    readAt: (row.read_at as string | null) ?? null,
    entityType: (row.entity_type as string | null) ?? null,
    entityId: (row.entity_id as string | null) ?? null,
  }));
}

export async function markNotificationRead(id: UUID): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', id)
    .is('read_at', null);
  if (error) throw toAppError(error);
}

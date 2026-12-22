import { getSupabase } from '@/infrastructure/supabase';
import { toAppError } from '@/core/errors';
import type { UUID } from '@/types/models';

export interface NovasTransaction {
  id: UUID;
  amount: number;
  reason: string;
  createdAt: string;
}

export async function getNovasBalance(userId: UUID): Promise<number> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('novas')
    .select('balance')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw toAppError(error);
  return (data?.balance as number | undefined) ?? 0;
}

export async function awardNovasForActivity(activityId: UUID): Promise<{ awarded: boolean; balance: number }> {
  const supabase = getSupabase();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw toAppError(userError);
  const userId = userData.user?.id;
  if (!userId) throw toAppError(new Error('not authenticated'));
  const { data, error } = await supabase.rpc('award_activity_novas', {
    activity_id: activityId,
  });
  if (error) throw toAppError(error);
  const balance = await getNovasBalance(userId);
  return { awarded: data === true, balance };
}

export async function listNovasTransactions(userId: UUID): Promise<NovasTransaction[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('novas_transactions')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) throw toAppError(error);
  return (data ?? []).map((row) => ({
    id: row.id as string,
    amount: row.amount as number,
    reason: row.reason as string,
    createdAt: row.created_at as string,
  }));
}

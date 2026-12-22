import { useEffect } from 'react';
import { getSupabase } from '@/infrastructure/supabase';
import { isSupabaseConfigured } from '@/core/config';
import { useAuthStore } from '@/store/auth-store';
import { clearContentCache } from '@/services/cache';

export function useSessionListener() {
  const setSession = useAuthStore((s) => s.setSession);
  useEffect(() => {
    if (!isSupabaseConfigured) {
      void clearContentCache();
      setSession(null);
      return;
    }
    const supabase = getSupabase();
    let previousUserId: string | null | undefined;
    const updateSession = (userId: string | null) => {
      if (previousUserId !== undefined && previousUserId !== userId) {
        void clearContentCache();
      }
      previousUserId = userId;
      setSession(userId);
    };
    supabase.auth.getSession().then(({ data }) => {
      updateSession(data.session?.user?.id ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      updateSession(session?.user?.id ?? null);
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, [setSession]);
}

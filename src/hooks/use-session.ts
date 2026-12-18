import { useEffect } from 'react';
import { getSupabase } from '@/infrastructure/supabase';
import { useAuthStore } from '@/store/auth-store';

export function useSessionListener() {
  const setSession = useAuthStore((s) => s.setSession);
  useEffect(() => {
    const supabase = getSupabase();
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session?.user?.id ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session?.user?.id ?? null);
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, [setSession]);
}

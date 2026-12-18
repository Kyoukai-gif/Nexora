import Constants from 'expo-constants';

function readEnv(key: string): string | undefined {
  const fromConstants = (Constants?.expoConfig?.extra as Record<string, string> | undefined)?.[key];
  return fromConstants ?? process.env[key];
}

export const supabaseUrl = readEnv('EXPO_PUBLIC_SUPABASE_URL') ?? '';
export const supabaseAnonKey = readEnv('EXPO_PUBLIC_SUPABASE_ANON_KEY') ?? '';

export const isSupabaseConfigured = supabaseUrl.length > 0 && supabaseAnonKey.length > 0;

export const APP = {
  name: 'Reviza',
  version: '0.1.0',
} as const;

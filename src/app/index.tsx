import { Redirect } from 'expo-router';
import { useAuthStore } from '@/store/auth-store';

export default function Index() {
  const userId = useAuthStore((s) => s.userId);
  return <Redirect href={userId ? '/(tabs)' : '/(auth)/welcome'} />;
}

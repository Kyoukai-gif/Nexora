import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { signInWithProvider } from '@/services/auth';
import { toAppError } from '@/core/errors';
import { space } from '@/theme';
import { Button, ErrorBanner } from '@/components/ui';

export function OAuthButtons() {
  const router = useRouter();
  const [loading, setLoading] = useState<'google' | 'apple' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const connect = async (provider: 'google' | 'apple') => {
    setLoading(provider);
    setError(null);
    try {
      const authenticated = await signInWithProvider(provider);
      if (authenticated) router.replace('/(tabs)');
    } catch (cause) {
      setError(toAppError(cause).userMessage);
    } finally {
      setLoading(null);
    }
  };

  return (
    <View style={styles.wrap}>
      {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}
      <Button title="Continuer avec Google" variant="secondary" onPress={() => void connect('google')} loading={loading === 'google'} disabled={loading !== null} />
      <Button title="Continuer avec Apple" variant="secondary" onPress={() => void connect('apple')} loading={loading === 'apple'} disabled={loading !== null} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
});

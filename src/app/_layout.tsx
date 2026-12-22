import React, { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import { Stack, Redirect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { ThemeProvider, useTheme } from '@/theme';
import { useSessionListener } from '@/hooks/use-session';
import { useAuthStore } from '@/store/auth-store';
import { applyPendingOnboarding } from '@/services/onboarding';
import { isSupabaseConfigured } from '@/core/config';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000, refetchOnWindowFocus: false },
  },
});

export default function RootLayout() {
  return (
    <ThemeProvider>
      <RootNavigator />
    </ThemeProvider>
  );
}

function RootNavigator() {
  useSessionListener();
  const userId = useAuthStore((s) => s.userId);
  const loading = useAuthStore((s) => s.loading);
  const { colors, isDark } = useTheme();

  useEffect(() => {
    if (userId && isSupabaseConfigured) {
      void applyPendingOnboarding(userId).catch(() => undefined);
    }
  }, [userId]);

  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  if (!fontsLoaded || loading) {
    return (
      <View style={[styles.splash, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={[styles.flex, Platform.OS === 'web' && styles.webFrame]}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
            <Stack.Protected guard={!userId}>
              <Stack.Screen name="(auth)" />
            </Stack.Protected>
            <Stack.Protected guard={!!userId}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="subject/[id]" />
              <Stack.Screen name="lesson/[id]" />
              <Stack.Screen name="assessment/new" />
              <Stack.Screen name="path/[id]" />
              <Stack.Screen name="activity/[id]" />
              <Stack.Screen name="mistakes" />
              <Stack.Screen name="subscription" />
              <Stack.Screen name="settings" />
              <Stack.Screen name="notifications" />
              <Stack.Screen name="progress" />
            </Stack.Protected>
          </Stack>
          {userId === null && !loading ? <Redirect href="/(auth)/welcome" /> : null}
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  webFrame: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});

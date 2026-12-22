import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Sparkles } from 'lucide-react-native';
import { radius, space, typography, useTheme } from '@/theme';
import { Button } from '@/components/ui';

export default function WelcomeScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        <View style={[styles.logo, { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}>
          <Text style={[styles.logoText, { color: colors.primary }]}>N</Text>
        </View>
        <Text style={[styles.name, { color: colors.textPrimary }]}>Novia</Text>
        <Text style={[styles.tagline, { color: colors.textSecondary }]}>
          Tes cours deviennent des parcours de révision personnalisés.
        </Text>
        <View style={[styles.promise, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Sparkles size={20} color={colors.primary} />
          <Text style={[styles.promiseText, { color: colors.textPrimary }]}>
            Importe, comprends, t’entraîne et progresse à ton rythme.
          </Text>
        </View>
      </View>
      <View style={styles.footer}>
        <Button title="Commencer" onPress={() => router.push('/(auth)/onboarding')} />
        <Link href="/(auth)/login" asChild>
          <Pressable accessibilityRole="link" hitSlop={8} style={styles.loginLink}>
            <Text style={[styles.loginText, { color: colors.primary }]}>J’ai déjà un compte</Text>
          </Pressable>
        </Link>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, padding: space.xxl },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 96, height: 96, borderRadius: radius.modal, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  logoText: { ...typography.display, fontSize: 48, lineHeight: 56 },
  name: { ...typography.display, marginTop: space.xxl },
  tagline: { ...typography.body, textAlign: 'center', marginTop: space.md, maxWidth: 320 },
  promise: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1, borderRadius: radius.card, padding: space.lg, marginTop: space.xxxl, maxWidth: 360 },
  promiseText: { ...typography.small, flex: 1 },
  footer: { gap: space.lg },
  loginLink: { alignItems: 'center', padding: space.sm },
  loginText: { ...typography.bodyMedium, fontWeight: '600' },
});

import React, { useState } from 'react';
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, Pressable } from 'react-native';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import * as Haptics from '@/utils/haptics';
import { signUp } from '@/services/auth';
import { toAppError } from '@/core/errors';
import { REQUIRED_PARENTAL_CONSENT_AGE } from '@/infrastructure/entitlements';
import { getSupabase } from '@/infrastructure/supabase';
import { applyPendingOnboarding } from '@/services/onboarding';
import { colors, typography, space, useTheme } from '@/theme';
import { Button, TextField, ErrorBanner } from '@/components/ui';
import { OAuthButtons } from '@/components/novia/OAuthButtons';

const currentYear = new Date().getFullYear();

const schema = z.object({
  displayName: z.string().min(2, 'Indiquez votre prénom'),
  email: z.string().email('Adresse e-mail invalide'),
  password: z.string().min(8, 'Minimum 8 caractères'),
  birthYear: z
    .string()
    .optional()
    .refine((v) => !v || (/^\d{4}$/.test(v) && Number(v) >= 1990 && Number(v) <= currentYear - 5), {
      message: 'Année de naissance invalide',
    }),
});
type FormValues = z.infer<typeof schema>;

export default function RegisterScreen() {
  const router = useRouter();
  const { colors: themeColors } = useTheme();
  const { firstName } = useLocalSearchParams<{ firstName?: string }>();
  const [serverError, setServerError] = useState<string | null>(null);
  const { control, handleSubmit, formState, watch } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { displayName: firstName ?? '', email: '', password: '', birthYear: '' },
  });
  const birthYear = watch('birthYear');
  const needsParental =
    birthYear && Number.isInteger(Number(birthYear)) && currentYear - Number(birthYear) < REQUIRED_PARENTAL_CONSENT_AGE + 1;

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await signUp(values.email, values.password, values.displayName);
      const { data: sessionData } = await getSupabase().auth.getSession();
      const user = sessionData.session?.user;
      if (!user) {
        router.replace({ pathname: '/(auth)/login', params: { registered: '1' } });
        return;
      }
      await applyPendingOnboarding(user.id).catch(() => undefined);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace('/(tabs)');
    } catch (e) {
      setServerError(toAppError(e).userMessage);
    }
  });

  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: themeColors.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: themeColors.textPrimary }]}>Créer un compte</Text>
        <Text style={[styles.subtitle, { color: themeColors.textSecondary }]}>Vos cours, vos données : strictement personnelles.</Text>
        {serverError ? <ErrorBanner message={serverError} onDismiss={() => setServerError(null)} /> : null}
        {needsParental ? (
          <ErrorBanner message="Compte mineur : le consentement d'un parent et l'accord du titulaire du paiement sont requis pour tout abonnement." />
        ) : null}
        <Controller
          control={control}
          name="displayName"
          render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
            <TextField label="Prénom" placeholder="Camille" value={value} onChangeText={onChange} onBlur={onBlur} error={error?.message} />
          )}
        />
        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
            <TextField label="E-mail" placeholder="vous@exemple.fr" value={value} onChangeText={onChange} onBlur={onBlur} error={error?.message} autoCapitalize="none" keyboardType="email-address" />
          )}
        />
        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
            <TextField label="Mot de passe" placeholder="8 caractères minimum" value={value} onChangeText={onChange} onBlur={onBlur} error={error?.message} secureTextEntry />
          )}
        />
        <Controller
          control={control}
          name="birthYear"
          render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
            <TextField label="Année de naissance (optionnel)" placeholder="2009" value={value} onChangeText={onChange} onBlur={onBlur} error={error?.message} keyboardType="number-pad" maxLength={4} />
          )}
        />
        <Button title="Créer mon compte" onPress={onSubmit} loading={formState.isSubmitting} />
        <OAuthButtons />
        <Link href="/(auth)/login" asChild>
          <Pressable hitSlop={8}>
            <Text style={[styles.link, { color: themeColors.primary }]}>Déjà un compte ? Se connecter</Text>
          </Pressable>
        </Link>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flexGrow: 1, justifyContent: 'center', padding: space.xxl },
  title: { ...typography.display, color: colors.textPrimary },
  subtitle: { ...typography.body, color: colors.textSecondary, marginTop: space.sm, marginBottom: space.xxl },
  link: { ...typography.bodyMedium, color: colors.primary, textAlign: 'center', marginTop: space.lg, fontWeight: '600' },
});

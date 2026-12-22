import React, { useState } from 'react';
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, Pressable } from 'react-native';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import * as Haptics from '@/utils/haptics';
import { signIn } from '@/services/auth';
import { toAppError } from '@/core/errors';
import { colors, typography, space, useTheme } from '@/theme';
import { Button, TextField, ErrorBanner } from '@/components/ui';
import { OAuthButtons } from '@/components/novia/OAuthButtons';

const schema = z.object({
  email: z.string().email('Adresse e-mail invalide'),
  password: z.string().min(6, 'Minimum 6 caractères'),
});
type FormValues = z.infer<typeof schema>;

export default function LoginScreen() {
  const router = useRouter();
  const { colors: themeColors } = useTheme();
  const { registered } = useLocalSearchParams<{ registered?: string }>();
  const [serverError, setServerError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await signIn(values.email, values.password);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace('/(tabs)');
    } catch (e) {
      setServerError(toAppError(e).userMessage);
    }
  });

  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: themeColors.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: themeColors.textPrimary }]}>Bon retour</Text>
        <Text style={[styles.subtitle, { color: themeColors.textSecondary }]}>Connectez-vous pour continuer vos révisions.</Text>
        {registered ? <Text style={[styles.linkStrong, { color: themeColors.primary }]}>Ton compte est créé. Vérifie tes e-mails si une confirmation est demandée, puis connecte-toi.</Text> : null}
        {serverError ? <ErrorBanner message={serverError} onDismiss={() => setServerError(null)} /> : null}
        <View style={styles.form}>
          <ControllerWrapper control={control} name="email" label="E-mail" placeholder="vous@exemple.fr" autoCapitalize="none" keyboardType="email-address" />
          <ControllerWrapper control={control} name="password" label="Mot de passe" placeholder="••••••••" secureTextEntry />
          <Button title="Se connecter" onPress={onSubmit} loading={formState.isSubmitting} />
          <Link href="/(auth)/forgot-password" asChild>
            <Pressable hitSlop={8}>
              <Text style={[styles.link, { color: themeColors.textSecondary }]}>Mot de passe oublié ?</Text>
            </Pressable>
          </Link>
          <Link href="/(auth)/register" asChild>
            <Pressable hitSlop={8}>
              <Text style={[styles.linkStrong, { color: themeColors.primary }]}>Créer un compte</Text>
            </Pressable>
          </Link>
        </View>
        <OAuthButtons />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

import { Controller, type Control } from 'react-hook-form';

function ControllerWrapper({
  control,
  name,
  label,
  placeholder,
  secureTextEntry,
  autoCapitalize,
  keyboardType,
}: {
  control: Control<FormValues>;
  name: keyof FormValues;
  label: string;
  placeholder: string;
  secureTextEntry?: boolean;
  autoCapitalize?: 'none' | 'sentences';
  keyboardType?: 'default' | 'email-address';
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
        <TextField
          label={label}
          placeholder={placeholder}
          value={value}
          onChangeText={onChange}
          onBlur={onBlur}
          error={error?.message}
          secureTextEntry={secureTextEntry}
          autoCapitalize={autoCapitalize}
          keyboardType={keyboardType}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flexGrow: 1, justifyContent: 'center', padding: space.xxl },
  title: { ...typography.display, color: colors.textPrimary },
  subtitle: { ...typography.body, color: colors.textSecondary, marginTop: space.sm, marginBottom: space.xxl },
  form: { gap: space.sm },
  link: { ...typography.small, color: colors.textSecondary, textAlign: 'center', marginTop: space.lg },
  linkStrong: { ...typography.bodyMedium, color: colors.primary, textAlign: 'center', marginTop: space.sm, fontWeight: '600' },
});

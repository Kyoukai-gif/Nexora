import React, { useState } from 'react';
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { resetPassword } from '@/services/auth';
import { toAppError } from '@/core/errors';
import { colors, typography, space, useTheme } from '@/theme';
import { Button, TextField, ErrorBanner, ScreenHeader } from '@/components/ui';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { colors: themeColors } = useTheme();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    try {
      await resetPassword(email);
      setSent(true);
    } catch (e) {
      setError(toAppError(e).userMessage);
    }
  };

  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: themeColors.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader title="Mot de passe oublié" />
      <View style={styles.container}>
        {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}
        {sent ? (
          <Text style={[styles.sent, { color: themeColors.textPrimary }]}>
            Si un compte existe pour cette adresse, un e-mail de réinitialisation a été envoyé.
          </Text>
        ) : (
          <>
            <Text style={[styles.help, { color: themeColors.textSecondary }]}>Saisissez votre adresse e-mail pour recevoir un lien de réinitialisation.</Text>
            <TextField label="E-mail" placeholder="vous@exemple.fr" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
            <Button title="Envoyer le lien" onPress={submit} disabled={!email.includes('@')} />
          </>
        )}
        <Button title="Retour à la connexion" variant="ghost" onPress={() => router.back()} style={{ marginTop: space.xl }} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { padding: space.xxl },
  help: { ...typography.body, color: colors.textSecondary, marginBottom: space.xl },
  sent: { ...typography.body, color: colors.textPrimary },
});

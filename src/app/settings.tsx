import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Switch, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Bell, ChevronRight, Moon, Volume2 } from 'lucide-react-native';
import { useAuthStore } from '@/store/auth-store';
import * as profileService from '@/services/profile';
import { toAppError } from '@/core/errors';
import { APP } from '@/core/config';
import { radius, space, typography, useTheme, type ThemeMode } from '@/theme';
import { Button, Card, ErrorBanner, ScreenHeader } from '@/components/ui';
import type { NotificationPreference } from '@/types/models';

const HAPTICS_KEY = 'novia:haptics-enabled';

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark, mode, setMode } = useTheme();
  const userId = useAuthStore((state) => state.userId);
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [hapticsEnabled, setHapticsEnabled] = useState(true);
  const preferences = useQuery({
    queryKey: ['notif-prefs', userId],
    queryFn: () => profileService.getNotificationPreferences(userId!),
    enabled: !!userId,
  });
  const updatePreferences = useMutation({
    mutationFn: (patch: Partial<NotificationPreference>) => {
      const current = preferences.data;
      if (!current) throw new Error('Préferences non chargées');
      return profileService.updateNotificationPreferences(userId!, { ...current, ...patch });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notif-prefs', userId] }),
    onError: (cause) => setError(toAppError(cause).userMessage),
  });

  useEffect(() => {
    void AsyncStorage.getItem(HAPTICS_KEY).then((value) => {
      if (value !== null) setHapticsEnabled(value === 'true');
    }).catch(() => undefined);
  }, []);

  const toggleHaptics = (value: boolean) => {
    setHapticsEnabled(value);
    void AsyncStorage.setItem(HAPTICS_KEY, String(value)).catch(() => setError('La préférence locale n’a pas pu être sauvegardée.'));
  };

  const prefs = preferences.data;
  return (
    <View style={[styles.safe, { paddingTop: insets.top, backgroundColor: colors.background }]}>
      <ScreenHeader title="Paramètres" subtitle="Adapte Novia à ton utilisation" />
      <ScrollView contentContainerStyle={styles.container}>
        {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}
        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Apparence</Text>
        <Card style={styles.card}>
          <SettingRow
            icon={<Moon size={20} color={colors.primary} />}
            title="Mode sombre"
            description="Adapte les cartes, les textes et les bordures au thème sombre."
            value={isDark}
            onValueChange={(value) => setMode(value ? 'dark' : 'light')}
          />
          <View style={styles.modeRow}>
            {(['system', 'light', 'dark'] as ThemeMode[]).map((item) => (
              <Pressable
                key={item}
                onPress={() => setMode(item)}
                accessibilityState={{ selected: mode === item }}
                style={[styles.modeButton, { backgroundColor: mode === item ? colors.primarySoft : colors.backgroundSecondary, borderColor: mode === item ? colors.primary : colors.border }]}
              >
                <Text style={[styles.modeText, { color: mode === item ? colors.primary : colors.textSecondary }]}>
                  {item === 'system' ? 'Système' : item === 'light' ? 'Clair' : 'Sombre'}
                </Text>
              </Pressable>
            ))}
          </View>
        </Card>

        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Notifications</Text>
        <Card style={styles.card}>
          <Pressable onPress={() => router.push('/notifications')} accessibilityRole="button" style={styles.linkRow}>
            <Bell size={20} color={colors.primary} />
            <Text style={[styles.linkText, { color: colors.textPrimary }]}>Centre de notifications</Text>
            <ChevronRight size={18} color={colors.textTertiary} />
          </Pressable>
          {preferences.isLoading ? <Text style={[styles.helper, { color: colors.textSecondary }]}>Chargement des préférences…</Text> : null}
          {preferences.isError ? <Text style={[styles.helper, { color: colors.error }]}>Préférences distantes indisponibles. Réessaie plus tard.</Text> : null}
          {prefs ? (
            <>
              <PreferenceSwitch label="Rappel de session" value={prefs.sessionReminder} disabled={updatePreferences.isPending} onValueChange={(value) => updatePreferences.mutate({ sessionReminder: value })} />
              <PreferenceSwitch label="Révisions espacées" value={prefs.spacedReview} disabled={updatePreferences.isPending} onValueChange={(value) => updatePreferences.mutate({ spacedReview: value })} />
              <PreferenceSwitch label="Reprise de parcours" value={prefs.pathResume} disabled={updatePreferences.isPending} onValueChange={(value) => updatePreferences.mutate({ pathResume: value })} />
              <PreferenceSwitch label="Échéance d’un contrôle" value={prefs.assessmentApproaching} disabled={updatePreferences.isPending} onValueChange={(value) => updatePreferences.mutate({ assessmentApproaching: value })} />
              <PreferenceSwitch label="Badges débloqués" value={prefs.achievementUnlocked} disabled={updatePreferences.isPending} onValueChange={(value) => updatePreferences.mutate({ achievementUnlocked: value })} />
            </>
          ) : null}
        </Card>

        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Sons et vibrations</Text>
        <Card style={styles.card}>
          <SettingRow
            icon={<Volume2 size={20} color={colors.primary} />}
            title="Retours haptiques"
            description="Vibrations légères après une validation ou une réussite."
            value={hapticsEnabled}
            onValueChange={toggleHaptics}
          />
        </Card>

        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Compte et abonnement</Text>
        <Card style={styles.card}>
          <SettingsLink label="Gérer mon abonnement" onPress={() => router.push('/subscription')} />
          <SettingsLink label="Compte et confidentialité" onPress={() => router.push('/(tabs)/account')} />
        </Card>

        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Informations</Text>
        <Card style={styles.card}>
          <Text style={[styles.infoText, { color: colors.textSecondary }]}>{APP.name} · version {APP.version}</Text>
          <Text style={[styles.infoText, { color: colors.textSecondary }]}>Tes données sont isolées par utilisateur et les clés IA restent côté serveur.</Text>
        </Card>
        <Button title="Retour au compte" variant="secondary" onPress={() => router.push('/(tabs)/account')} />
      </ScrollView>
    </View>
  );
}

function SettingRow({ icon, title, description, value, onValueChange }: { icon: React.ReactNode; title: string; description: string; value: boolean; onValueChange: (value: boolean) => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.settingRow}>
      {icon}
      <View style={styles.settingText}>
        <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>{title}</Text>
        <Text style={[styles.settingDescription, { color: colors.textSecondary }]}>{description}</Text>
      </View>
      <Switch value={value} onValueChange={onValueChange} trackColor={{ false: colors.border, true: colors.primarySoft }} thumbColor={value ? colors.primary : colors.textTertiary} />
    </View>
  );
}

function PreferenceSwitch({ label, value, disabled, onValueChange }: { label: string; value: boolean; disabled: boolean; onValueChange: (value: boolean) => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.preferenceRow}>
      <Text style={[styles.preferenceLabel, { color: colors.textPrimary }]}>{label}</Text>
      <Switch value={value} disabled={disabled} onValueChange={onValueChange} trackColor={{ false: colors.border, true: colors.primarySoft }} thumbColor={value ? colors.primary : colors.textTertiary} />
    </View>
  );
}

function SettingsLink({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.settingsLink, { opacity: pressed ? 0.6 : 1 }]}>
      <Text style={[styles.linkText, { color: colors.textPrimary }]}>{label}</Text>
      <ChevronRight size={18} color={colors.textTertiary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: space.xl, gap: space.md, paddingBottom: space.xxxl * 2 },
  sectionTitle: { ...typography.h3, marginTop: space.lg },
  card: { gap: space.md, borderRadius: radius.card },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  settingText: { flex: 1, gap: 4 },
  settingTitle: { ...typography.bodyMedium, fontWeight: '600' },
  settingDescription: { ...typography.caption },
  modeRow: { flexDirection: 'row', gap: space.sm },
  modeButton: { flex: 1, alignItems: 'center', paddingVertical: space.sm, borderRadius: radius.small, borderWidth: 1 },
  modeText: { ...typography.caption, fontWeight: '600' },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  linkText: { ...typography.bodyMedium, flex: 1 },
  helper: { ...typography.caption },
  preferenceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  preferenceLabel: { ...typography.body, flex: 1 },
  settingsLink: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  infoText: { ...typography.small },
});

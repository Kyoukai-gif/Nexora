import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { showAlert } from '@/utils/dialog';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Bell, ChevronRight, LogOut, Settings, ShieldAlert, Sparkles } from 'lucide-react-native';
import { useAuthStore } from '@/store/auth-store';
import { useProfile, useSubscription } from '@/hooks/use-queries';
import { signOut, deleteAccountData } from '@/services/auth';
import { toAppError } from '@/core/errors';
import { rankFromXp } from '@/domain/gamification';
import { radius, space, typography, useTheme } from '@/theme';
import { Card, Badge, Button, ProgressBar, SkeletonList } from '@/components/ui';
import { NoviaHeader } from '@/components/novia/NoviaHeader';

export default function AccountScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const userId = useAuthStore((state) => state.userId);
  const { data: profile, isLoading } = useProfile(userId);
  const { data: subscription } = useSubscription(userId);
  const rank = profile ? rankFromXp(profile.totalXp) : null;

  const confirmDelete = () => {
    showAlert(
      'Supprimer mes données',
      'Toutes tes données (cours, parcours, statistiques) seront définitivement supprimées. Continuer ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteAccountData();
              await signOut();
            } catch (cause) {
              showAlert('Erreur', toAppError(cause).userMessage);
            }
          },
        },
      ],
    );
  };

  const confirmSignOut = () => {
    showAlert('Se déconnecter', 'Veux-tu te déconnecter ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Se déconnecter', style: 'destructive', onPress: () => void signOut() },
    ]);
  };

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
        <NoviaHeader />
        <View style={styles.body}><SkeletonList rows={5} /></View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <NoviaHeader />
      <ScrollView contentContainerStyle={styles.container}>
        <Card style={styles.card}>
          <View style={styles.profileRow}>
            <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
              <Text style={[styles.avatarText, { color: colors.primary }]}>{(profile?.displayName ?? 'U').charAt(0).toUpperCase()}</Text>
            </View>
            <View style={styles.profileText}>
              <Text style={[styles.name, { color: colors.textPrimary }]}>{profile?.displayName ?? 'Utilisateur'}</Text>
              <Text style={[styles.email, { color: colors.textSecondary }]}>{profile?.email}</Text>
            </View>
            <Badge label={(subscription?.plan ?? 'free').toUpperCase()} tone={subscription?.plan === 'free' ? 'neutral' : 'primary'} />
          </View>
          <View style={styles.progressBlock}>
            <ProgressBar progress={rank?.progress ?? 0} />
            <Text style={[styles.small, { color: colors.textSecondary }]}>
              Rang {rank?.level ?? '—'} · {rank?.name ?? 'Indisponible'} · série de {profile?.streakDays ?? 0} jour(s)
            </Text>
          </View>
        </Card>

        <MenuItem label="Paramètres" description="Thème, notifications et préférences" icon={<Settings size={20} color={colors.primary} />} onPress={() => router.push('/settings')} />
        <MenuItem label="Notifications" description="Centre de notifications Novia" icon={<Bell size={20} color={colors.primary} />} onPress={() => router.push('/notifications')} />
        <MenuItem
          label="Abonnement"
          description={subscription?.plan === 'free' ? 'GRATUIT — découvrir Pro' : 'Gérer votre abonnement'}
          icon={<Sparkles size={20} color={colors.warning} />}
          onPress={() => router.push('/subscription')}
        />
        <MenuItem label="Mes erreurs" description="Remédiation ciblée" icon={<ShieldAlert size={20} color={colors.error} />} onPress={() => router.push('/mistakes')} />
        <MenuItem label="Se déconnecter" description="Fermer la session sur cet appareil" icon={<LogOut size={20} color={colors.textSecondary} />} onPress={confirmSignOut} />

        <Card style={styles.card}>
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>Données et confidentialité</Text>
          <Text style={[styles.small, { color: colors.textSecondary }]}>
            Tes données sont isolées par utilisateur (Row Level Security). La suppression est définitive et demande une confirmation.
          </Text>
          <Button title="Supprimer toutes mes données" variant="danger" onPress={confirmDelete} style={{ marginTop: space.lg }} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

function MenuItem({ label, description, icon, onPress }: { label: string; description: string; icon: React.ReactNode; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Card onPress={onPress}>
      <View style={styles.menuRow}>
        {icon}
        <View style={styles.menuText}>
          <Text style={[styles.menuLabel, { color: colors.textPrimary }]}>{label}</Text>
          <Text style={[styles.small, { color: colors.textSecondary }]}>{description}</Text>
        </View>
        <ChevronRight size={18} color={colors.textTertiary} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: space.xl, gap: space.lg },
  body: { padding: space.xl },
  card: { gap: space.md, borderRadius: radius.card },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  profileText: { flex: 1 },
  avatar: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  avatarText: { ...typography.h2 },
  name: { ...typography.h3 },
  email: { ...typography.small },
  small: { ...typography.small },
  progressBlock: { gap: space.md, marginTop: space.lg },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  menuText: { flex: 1, gap: 4 },
  menuLabel: { ...typography.bodyMedium, fontWeight: '600' },
  cardTitle: { ...typography.h3 },
});

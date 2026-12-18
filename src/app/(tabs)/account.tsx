import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronRight, LogOut, ShieldAlert, Sparkles } from 'lucide-react-native';
import { useAuthStore } from '@/store/auth-store';
import { useProfile, useSubscription } from '@/hooks/use-queries';
import { signOut, deleteAccountData } from '@/services/auth';
import { toAppError } from '@/core/errors';
import { levelFromXp } from '@/domain/xp';
import { colors, typography, radius, space } from '@/theme';
import { Card, Badge, Button, ProgressBar, SkeletonList } from '@/components/ui';

export default function AccountScreen() {
  const router = useRouter();
  const userId = useAuthStore((s) => s.userId);
  const { data: profile, isLoading } = useProfile(userId);
  const { data: subscription } = useSubscription(userId);

  const confirmDelete = () => {
    Alert.alert(
      'Supprimer mes données',
      'Toutes vos données (cours, parcours, statistiques) seront définitivement supprimées. Continuer ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteAccountData();
              await signOut();
            } catch (e) {
              Alert.alert('Erreur', toAppError(e).userMessage);
            }
          },
        },
      ],
    );
  };

  const confirmSignOut = () => {
    Alert.alert('Se déconnecter', 'Voulez-vous vous déconnecter ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Se déconnecter', style: 'destructive', onPress: () => signOut() },
    ]);
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.body}><SkeletonList rows={5} /></View>
      </SafeAreaView>
    );
  }

  const level = levelFromXp(profile?.totalXp ?? 0);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Card style={styles.card}>
          <View style={styles.profileRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{(profile?.displayName ?? 'U').charAt(0).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{profile?.displayName ?? 'Utilisateur'}</Text>
              <Text style={styles.email}>{profile?.email}</Text>
            </View>
            <Badge
              label={(subscription?.plan ?? 'free').toUpperCase()}
              tone={subscription?.plan === 'free' ? 'neutral' : 'accent'}
            />
          </View>
          <View style={{ gap: space.md, marginTop: space.lg }}>
            <ProgressBar progress={level.intoLevel / level.forNextLevel} color={colors.accent} />
            <Text style={styles.small}>
              Niveau {level.level} — {level.intoLevel}/{level.forNextLevel} XP · série de {profile?.streakDays ?? 0} jour(s)
            </Text>
          </View>
        </Card>

        <MenuItem
          label="Abonnement"
          description={`${(subscription?.plan ?? 'free') === 'free' ? 'Plan gratuit — passer à Plus' : 'Gérer votre abonnement'}`}
          icon={<Sparkles size={20} color={colors.accent} />}
          onPress={() => router.push('/subscription')}
        />
        <MenuItem
          label="Mes erreurs"
          description="Remédiation ciblée"
          icon={<ShieldAlert size={20} color={colors.error} />}
          onPress={() => router.push('/mistakes')}
        />
        <MenuItem
          label="Se déconnecter"
          description="Fermer la session sur cet appareil"
          icon={<LogOut size={20} color={colors.textSecondary} />}
          onPress={confirmSignOut}
        />

        <Card style={styles.card}>
          <Text style={styles.cardTitle}>Données et confidentialité</Text>
          <Text style={styles.small}>
            Vos données sont isolées par utilisateur (Row Level Security). Vous pouvez les exporter sur demande ou les
            supprimer définitivement ci-dessous.
          </Text>
          <Button title="Supprimer toutes mes données" variant="danger" onPress={confirmDelete} style={{ marginTop: space.lg }} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

function MenuItem({ label, description, icon, onPress }: { label: string; description: string; icon: React.ReactNode; onPress: () => void }) {
  return (
    <Card onPress={onPress}>
      <View style={styles.menuRow}>
        {icon}
        <View style={{ flex: 1 }}>
          <Text style={styles.menuLabel}>{label}</Text>
          <Text style={styles.small}>{description}</Text>
        </View>
        <ChevronRight size={18} color={colors.textTertiary} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: space.xl, gap: space.lg },
  body: { padding: space.xl },
  card: { gap: space.md },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { ...typography.h2, color: colors.primary },
  name: { ...typography.h3, color: colors.textPrimary },
  email: { ...typography.small, color: colors.textSecondary },
  small: { ...typography.small, color: colors.textSecondary },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  menuLabel: { ...typography.bodyMedium, color: colors.textPrimary, fontWeight: '600' },
  cardTitle: { ...typography.h3, color: colors.textPrimary },
});

import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Flame, Award, Medal, Coins } from 'lucide-react-native';
import { useAuthStore } from '@/store/auth-store';
import { useAchievements, useProfile } from '@/hooks/use-queries';
import { BADGE_DEFINITIONS, RANK_NAMES, rankFromXp } from '@/domain/gamification';
import * as statsService from '@/services/stats';
import * as novasService from '@/services/novas';
import { space, typography, radius, useTheme } from '@/theme';
import { Badge, Card, EmptyState, ProgressBar, ScreenHeader, SkeletonList } from '@/components/ui';

type Section = 'streak' | 'rank' | 'badges';

export default function ProgressScreen() {
  const params = useLocalSearchParams<{ section?: string }>();
  const section: Section = params.section === 'streak' || params.section === 'badges' ? params.section : 'rank';
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const userId = useAuthStore((state) => state.userId);
  const { data: profile, isLoading: profileLoading } = useProfile(userId);
  const { data: achievements } = useAchievements(userId);
  const sessions = useQuery({
    queryKey: ['progress-sessions', userId],
    queryFn: () => statsService.listSessions(userId!, 30),
    enabled: !!userId && section === 'streak',
  });
  const novas = useQuery({
    queryKey: ['novas', userId],
    queryFn: () => novasService.getNovasBalance(userId!),
    enabled: !!userId,
  });
  const rank = profile ? rankFromXp(profile.totalXp) : null;
  const unlocked = new Set((achievements ?? []).map((achievement) => achievement.achievementKey));
  const title = section === 'streak' ? 'Série quotidienne' : section === 'badges' ? 'Collection de badges' : 'Rangs Novia';

  return (
    <View style={[styles.safe, { paddingTop: insets.top, backgroundColor: colors.background }]}>
      <ScreenHeader title={title} subtitle="Progression calculée à partir de tes activités réelles" />
      {profileLoading ? (
        <View style={styles.body}><SkeletonList rows={4} /></View>
      ) : (
        <ScrollView contentContainerStyle={styles.container}>
          {section === 'streak' ? (
            <>
              <Card style={styles.heroCard}>
                <Flame size={28} color={colors.warning} />
                <Text style={[styles.heroValue, { color: colors.textPrimary }]}>{profile?.streakDays ?? 0} jour(s)</Text>
                <Text style={[styles.heroText, { color: colors.textSecondary }]}>Série actuelle · dernière activité : {profile?.lastActiveDate ?? 'aucune'}</Text>
              </Card>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Tes 7 derniers jours</Text>
              <Card style={styles.weekCard}>
                <View style={styles.weekRow}>
                  {lastSevenDays().map((day) => {
                    const active = (sessions.data ?? []).some((session) => session.startedAt.slice(0, 10) === day.iso);
                    return (
                      <View key={day.iso} style={styles.day}>
                        <Text style={[styles.dayLabel, { color: colors.textSecondary }]}>{day.label}</Text>
                        <View style={[styles.dayDot, { backgroundColor: active ? colors.success : colors.backgroundSecondary }]} />
                      </View>
                    );
                  })}
                </View>
                {sessions.isError ? <Text style={[styles.errorText, { color: colors.error }]}>L’historique des sessions est momentanément indisponible.</Text> : null}
              </Card>
            </>
          ) : null}

          {section === 'rank' ? (
            <>
              <Card style={styles.heroCard}>
                <Award size={28} color={colors.primary} />
                <Text style={[styles.heroValue, { color: colors.textPrimary }]}>{rank?.name ?? 'Rang indisponible'}</Text>
                <Text style={[styles.heroText, { color: colors.textSecondary }]}>
                  Rang {rank?.level ?? '—'} sur 30 · {profile?.totalXp ?? 0} XP
                </Text>
                {rank ? <ProgressBar progress={rank.progress} /> : null}
                {rank?.nextMinimumXp !== null && rank ? <Text style={[styles.heroText, { color: colors.textSecondary }]}>Prochain rang à {rank.nextMinimumXp} XP</Text> : null}
              </Card>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Les 30 rangs</Text>
              <View style={styles.rankList}>
                {RANK_NAMES.map((name, index) => {
                  const current = rank?.level === index + 1;
                  const reached = (rank?.level ?? 0) > index + 1;
                  return (
                    <View key={name} style={[styles.rankRow, { backgroundColor: current ? colors.primarySoft : colors.surface, borderColor: current ? colors.primary : colors.border }]}>
                      <Text style={[styles.rankNumber, { color: current ? colors.primary : colors.textSecondary }]}>{index + 1}</Text>
                      <Text style={[styles.rankName, { color: colors.textPrimary }]}>{name}</Text>
                      {reached || current ? <Badge label={current ? 'Actuel' : 'Atteint'} tone={current ? 'primary' : 'success'} /> : null}
                    </View>
                  );
                })}
              </View>
            </>
          ) : null}

          {section === 'badges' ? (
            <>
              <Card style={styles.heroCard}>
                <Medal size={28} color={colors.success} />
                <Text style={[styles.heroValue, { color: colors.textPrimary }]}>{unlocked.size} / {BADGE_DEFINITIONS.length}</Text>
                <Text style={[styles.heroText, { color: colors.textSecondary }]}>Badges obtenus</Text>
              </Card>
              <View style={styles.badgeList}>
                {BADGE_DEFINITIONS.map((badge) => {
                  const obtained = unlocked.has(badge.key);
                  return (
                    <Card key={badge.key} style={[styles.badgeCard, !obtained && { opacity: 0.65 }]}>
                      <View style={styles.badgeRow}>
                        <View style={[styles.badgeIcon, { backgroundColor: obtained ? colors.successSoft : colors.backgroundSecondary }]}>
                          <Medal size={20} color={obtained ? colors.success : colors.textTertiary} />
                        </View>
                        <View style={styles.badgeText}>
                          <Text style={[styles.badgeName, { color: colors.textPrimary }]}>{badge.name}</Text>
                          <Text style={[styles.badgeDescription, { color: colors.textSecondary }]}>{badge.description}</Text>
                          <Text style={[styles.badgeCondition, { color: colors.textTertiary }]}>Condition : {badge.condition}</Text>
                        </View>
                        <Badge label={obtained ? 'Obtenu' : 'À débloquer'} tone={obtained ? 'success' : 'neutral'} />
                      </View>
                    </Card>
                  );
                })}
              </View>
            </>
          ) : null}

          <Card style={styles.novasCard}>
            <View style={styles.novasRow}>
              <Coins size={22} color={colors.warning} />
              <View style={styles.novasText}>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Solde de Novas</Text>
                <Text style={[styles.heroText, { color: colors.textSecondary }]}>Les gains sont confirmés par le serveur.</Text>
              </View>
              <Text style={[styles.novasValue, { color: colors.primary }]}>{novas.isLoading ? '—' : novas.isError ? 'Indisponible' : novas.data ?? 0}</Text>
            </View>
            {novas.isError ? <Text style={[styles.errorText, { color: colors.error }]}>Le service des Novas n’est pas disponible dans cette configuration.</Text> : null}
          </Card>
          {(section === 'streak' && (sessions.data ?? []).length === 0 && !sessions.isLoading) || (section === 'badges' && unlocked.size === 0) ? (
            <EmptyState title="Rien à afficher pour le moment" description="Tes prochaines activités réelles alimenteront cet espace." />
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

function lastSevenDays(): Array<{ iso: string; label: string }> {
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    return { iso: date.toISOString().slice(0, 10), label: date.toLocaleDateString('fr-FR', { weekday: 'short' }).slice(0, 2) };
  });
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  body: { padding: space.xl },
  container: { padding: space.xl, gap: space.lg, paddingBottom: space.xxxl * 2 },
  heroCard: { alignItems: 'center', gap: space.md, borderRadius: radius.card },
  heroValue: { ...typography.h1, textAlign: 'center' },
  heroText: { ...typography.small, textAlign: 'center' },
  sectionTitle: { ...typography.h3, marginTop: space.sm },
  weekCard: { paddingVertical: space.xl },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: space.sm },
  dayLabel: { ...typography.caption },
  dayDot: { width: 14, height: 14, borderRadius: 7 },
  rankList: { gap: space.sm },
  rankRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1, borderRadius: radius.small, padding: space.md },
  rankNumber: { ...typography.bodyMedium, width: 28 },
  rankName: { ...typography.body, flex: 1 },
  badgeList: { gap: space.md },
  badgeCard: { padding: space.lg },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  badgeIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  badgeText: { flex: 1, gap: 4 },
  badgeName: { ...typography.bodyMedium, fontWeight: '600' },
  badgeDescription: { ...typography.caption },
  badgeCondition: { ...typography.micro },
  novasCard: { marginTop: space.lg },
  novasRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  novasText: { flex: 1 },
  novasValue: { ...typography.h2, fontWeight: '700' },
  errorText: { ...typography.caption, marginTop: space.md },
});

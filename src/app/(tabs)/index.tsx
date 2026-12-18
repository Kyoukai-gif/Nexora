import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CalendarClock, AlertTriangle, Route as RouteIcon } from 'lucide-react-native';
import { useAuthStore } from '@/store/auth-store';
import { useAssessments, usePaths, useMistakes, useProfile, useActivities } from '@/hooks/use-queries';
import { colors, typography, radius, space } from '@/theme';
import { Card, Badge, EmptyState, SkeletonList, ProgressBar } from '@/components/ui';
import { computePathProgress } from '@/services/paths';

function daysUntil(dateIso: string): number {
  return Math.ceil((new Date(dateIso).getTime() - Date.now()) / 86_400_000);
}

export default function HomeScreen() {
  const router = useRouter();
  const userId = useAuthStore((s) => s.userId);
  const { data: assessments, isLoading: loadingAssessments } = useAssessments(userId);
  const { data: paths, isLoading: loadingPaths } = usePaths(userId);
  const { data: mistakes } = useMistakes(userId);
  const { data: profile } = useProfile(userId);

  const upcoming = (assessments ?? [])
    .filter((a) => a.status === 'active' && daysUntil(a.assessmentDate) >= 0)
    .sort((a, b) => new Date(a.assessmentDate).getTime() - new Date(b.assessmentDate).getTime());
  const nextAssessment = upcoming[0];
  const openMistakes = (mistakes ?? []).filter((m) => m.resolution !== 'resolved').length;
  const activePath = (paths ?? []).find((p) => p.status === 'active');

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.greeting}>Bonjour{profile ? ` ${profile.displayName}` : ''}</Text>
        <Text style={styles.date}>On continue la progression.</Text>

        {loadingAssessments || loadingPaths ? (
          <SkeletonList rows={3} />
        ) : (
          <>
            {nextAssessment ? (
              <Card style={styles.card} onPress={() => router.push(`/(tabs)/paths`)}>
                <View style={styles.row}>
                  <View style={styles.iconWrap}>
                    <CalendarClock size={22} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{nextAssessment.title}</Text>
                    <Text style={styles.cardText}>
                      {daysUntil(nextAssessment.assessmentDate) === 0
                        ? "C'est aujourd'hui"
                        : `Dans ${daysUntil(nextAssessment.assessmentDate)} jour(s)`}
                    </Text>
                  </View>
                  <Badge label={`Objectif ${nextAssessment.targetGrade}/20`} tone="primary" />
                </View>
              </Card>
            ) : (
              <Card style={styles.card}>
                <EmptyState
                  title="Aucun contrôle programmé"
                  description="Créez un contrôle depuis une matière pour générer un parcours de révision."
                  actionLabel="Voir mes cours"
                  onAction={() => router.push('/(tabs)/courses')}
                />
              </Card>
            )}

            {activePath ? (
              <PathPreviewCard pathId={activePath.id} />
            ) : null}

            <Card style={styles.card} onPress={() => router.push('/mistakes')}>
              <View style={styles.row}>
                <View style={[styles.iconWrap, { backgroundColor: colors.errorSoft }]}>
                  <AlertTriangle size={22} color={colors.error} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>Mes erreurs</Text>
                  <Text style={styles.cardText}>
                    {openMistakes === 0 ? 'Rien à retravailler, bravo' : `${openMistakes} erreur(s) à retravailler`}
                  </Text>
                </View>
                <Badge label={openMistakes === 0 ? 'OK' : 'Action'} tone={openMistakes === 0 ? 'success' : 'warning'} />
              </View>
            </Card>

            {profile ? (
              <Card style={styles.card}>
                <View style={styles.row}>
                  <View style={[styles.iconWrap, { backgroundColor: colors.accentSoft }]}>
                    <RouteIcon size={22} color={colors.accent} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>Objectif du jour</Text>
                    <Text style={styles.cardText}>{profile.dailyGoalActivities} activité(s)</Text>
                  </View>
                  <Badge label={`Niveau ${Math.floor(profile.totalXp / 300) + 1}`} tone="accent" />
                </View>
              </Card>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function PathPreviewCard({ pathId }: { pathId: string }) {
  const router = useRouter();
  const { data: activities } = useActivities(pathId);
  const progress = computePathProgress(activities ?? []);
  return (
    <Card style={styles.card} onPress={() => router.push(`/path/${pathId}`)}>
      <Text style={styles.cardTitle}>Parcours en cours</Text>
      <ProgressBar progress={progress.completedRatio} />
      <Text style={styles.cardText}>
        {Math.round(progress.completedRatio * 100)}% complété — prochaine étape disponible
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: space.xl, gap: space.lg },
  greeting: { ...typography.display, color: colors.textPrimary },
  date: { ...typography.body, color: colors.textSecondary, marginBottom: space.lg },
  card: { marginBottom: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  iconWrap: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { ...typography.h3, color: colors.textPrimary },
  cardText: { ...typography.small, color: colors.textSecondary, marginTop: 4 },
});

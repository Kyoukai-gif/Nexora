import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Lock, CheckCircle2, Play } from 'lucide-react-native';
import * as Haptics from '@/utils/haptics';
import { useAuthStore } from '@/store/auth-store';
import { useActivities, useModules, usePaths, useAssessments } from '@/hooks/use-queries';
import { computePathProgress } from '@/services/paths';
import { phaseDescription, phaseTitle } from '@/domain/path-assembly';
import type { LearningActivityRow, LearningModuleRow } from '@/types/models';
import { radius, space, typography, useTheme } from '@/theme';
import { Card, Badge, SkeletonList, ScreenHeader, ProgressBar, Button, EmptyState } from '@/components/ui';

type LevelState = 'locked' | 'available' | 'in_progress' | 'completed';

export default function PathScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const userId = useAuthStore((state) => state.userId);
  const { data: activities, isLoading: loadingActivities, isError } = useActivities(id);
  const { data: modules, isLoading: loadingModules } = useModules(id);
  const { data: paths } = usePaths(userId);
  const { data: assessments } = useAssessments(userId);
  const [lockedMessage, setLockedMessage] = useState<string | null>(null);
  const path = (paths ?? []).find((candidate) => candidate.id === id);
  const assessment = (assessments ?? []).find((candidate) => candidate.id === path?.assessmentId);
  const progress = computePathProgress(activities ?? []);
  const next = activities?.find((activity) => activity.status === 'available' || activity.status === 'in_progress');
  const loading = loadingActivities || loadingModules;

  const openLevel = (module: LearningModuleRow) => {
    const levelActivities = (activities ?? []).filter((activity) => activity.moduleId === module.id);
    const state = levelState(levelActivities);
    if (state === 'locked') {
      setLockedMessage('Termine le niveau précédent avec le score de maîtrise requis pour débloquer celui-ci.');
      return;
    }
    const target = levelActivities.find((activity) => activity.status === 'in_progress')
      ?? levelActivities.find((activity) => activity.status === 'available')
      ?? levelActivities[0];
    if (target) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      router.push(`/activity/${target.id}`);
    }
  };

  return (
    <View style={[styles.safe, { paddingTop: insets.top, backgroundColor: colors.background }]}>
      <ScreenHeader
        title={assessment?.title ?? 'Parcours Novia'}
        subtitle={assessment ? `Contrôle le ${new Date(assessment.assessmentDate).toLocaleDateString('fr-FR')}` : undefined}
      />
      <View style={styles.progressWrap}>
        <ProgressBar progress={progress.completedRatio} color={colors.primary} />
        <Text style={[styles.progressText, { color: colors.textSecondary }]}>
          {Math.round(progress.completedRatio * 100)}% complété · {Math.round(progress.masteredRatio * 100)}% maîtrisé
        </Text>
      </View>

      {loading ? (
        <View style={styles.body}><SkeletonList rows={6} /></View>
      ) : isError ? (
        <View style={styles.body}>
          <EmptyState title="Parcours indisponible" description="Les données du parcours n’ont pas pu être chargées. Vérifie ta connexion." />
        </View>
      ) : (modules ?? []).length === 0 ? (
        <View style={styles.body}>
          <EmptyState title="Parcours vide" description="Les niveaux n’ont pas encore été générés. Réessaie depuis la création du contrôle." />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.timeline}>
          {lockedMessage ? <Text style={[styles.lockedMessage, { color: colors.warning }]}>{lockedMessage}</Text> : null}
          {(modules ?? []).map((module, index) => {
            const levelActivities = (activities ?? []).filter((activity) => activity.moduleId === module.id);
            const state = levelState(levelActivities);
            return (
              <LevelCard
                key={module.id}
                module={module}
                index={index}
                state={state}
                activities={levelActivities}
                isLast={index === (modules ?? []).length - 1}
                onPress={() => openLevel(module)}
              />
            );
          })}
        </ScrollView>
      )}

      {next ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + space.lg }]}>
          <Button
            title={next.status === 'in_progress' ? 'Reprendre' : 'Activité suivante'}
            onPress={() => router.push(`/activity/${next.id}`)}
            icon={<Play size={18} color={colors.white} />}
          />
        </View>
      ) : null}
    </View>
  );
}

function levelState(activities: LearningActivityRow[]): LevelState {
  if (activities.length === 0 || activities.every((activity) => activity.status === 'locked')) return 'locked';
  if (activities.every((activity) => activity.status === 'completed' || activity.status === 'mastered')) return 'completed';
  if (activities.some((activity) => activity.status === 'in_progress' || activity.status === 'completed' || activity.status === 'mastered')) return 'in_progress';
  return 'available';
}

function LevelCard({
  module,
  index,
  state,
  activities,
  isLast,
  onPress,
}: {
  module: LearningModuleRow;
  index: number;
  state: LevelState;
  activities: LearningActivityRow[];
  isLast: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const completedCount = activities.filter((activity) => activity.status === 'completed' || activity.status === 'mastered').length;
  const badge = state === 'locked'
    ? { label: 'Verrouillé', tone: 'neutral' as const }
    : state === 'completed'
      ? { label: 'Terminé', tone: 'success' as const }
      : state === 'in_progress'
        ? { label: 'En cours', tone: 'primary' as const }
        : { label: 'Disponible', tone: 'primary' as const };
  return (
    <View style={styles.nodeRow}>
      <View style={styles.nodeColumn}>
        <View style={[
          styles.nodeDot,
          { backgroundColor: state === 'locked' ? colors.backgroundSecondary : state === 'completed' ? colors.successSoft : colors.primarySoft },
          { borderColor: state === 'locked' ? colors.border : state === 'completed' ? colors.success : colors.primary },
        ]}>
          {state === 'locked' ? <Lock size={16} color={colors.textTertiary} /> : state === 'completed' ? <CheckCircle2 size={16} color={colors.success} /> : <Text style={[styles.nodeNumber, { color: colors.primary }]}>{index + 1}</Text>}
        </View>
        {!isLast ? <View style={[styles.connector, { backgroundColor: state === 'locked' ? colors.border : colors.primarySoft }]} /> : null}
      </View>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${phaseTitle(module.phase)}, ${badge.label}`} style={{ flex: 1 }}>
        <Card style={[styles.levelCard, state === 'locked' && { opacity: 0.62 }]}>
          <View style={styles.levelHeader}>
            <View style={styles.levelTitleWrap}>
              <Text style={[styles.levelTitle, { color: colors.textPrimary }]}>{phaseTitle(module.phase)}</Text>
              <Text style={[styles.levelDescription, { color: colors.textSecondary }]}>{phaseDescription(module.phase)}</Text>
            </View>
            <Badge label={badge.label} tone={badge.tone} />
          </View>
          <ProgressBar progress={activities.length === 0 ? 0 : completedCount / activities.length} color={state === 'completed' ? colors.success : colors.primary} />
          <Text style={[styles.levelMeta, { color: colors.textSecondary }]}>
            {completedCount} / {activities.length} étape(s) terminée(s)
          </Text>
        </Card>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  progressWrap: { paddingHorizontal: space.xl, gap: space.sm },
  progressText: { ...typography.small },
  body: { padding: space.xl },
  timeline: { padding: space.xl, paddingTop: space.lg },
  lockedMessage: { ...typography.small, marginBottom: space.lg },
  nodeRow: { flexDirection: 'row' },
  nodeColumn: { alignItems: 'center', width: 40 },
  nodeDot: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  nodeNumber: { ...typography.caption, fontWeight: '700' },
  connector: { width: 2, flex: 1, marginVertical: 4 },
  levelCard: { flex: 1, marginBottom: space.lg, borderRadius: radius.card, gap: space.md },
  levelHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  levelTitleWrap: { flex: 1, gap: 4 },
  levelTitle: { ...typography.h3, fontWeight: '600' },
  levelDescription: { ...typography.caption },
  levelMeta: { ...typography.caption },
  footer: { paddingHorizontal: space.xl },
});

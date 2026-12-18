import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Lock, Circle, CircleDot, CheckCircle2, Award, Play } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useActivities, usePaths, useAssessments } from '@/hooks/use-queries';
import { computePathProgress } from '@/services/paths';
import { colors, typography, radius, space } from '@/theme';
import { Card, Badge, SkeletonList, ScreenHeader, ProgressBar, Button, EmptyState } from '@/components/ui';
import type { LearningActivityRow } from '@/types/models';
import type { ActivityStatus } from '@/domain/types';

const STATUS_META: Record<ActivityStatus, { icon: React.ReactNode; tone: 'neutral' | 'primary' | 'success' | 'warning'; label: string }> = {
  locked: { icon: <Lock size={16} color={colors.textTertiary} />, tone: 'neutral', label: 'Verrouillé' },
  available: { icon: <Circle size={16} color={colors.primary} />, tone: 'primary', label: 'Disponible' },
  in_progress: { icon: <CircleDot size={16} color={colors.warning} />, tone: 'warning', label: 'En cours' },
  completed: { icon: <CheckCircle2 size={16} color={colors.primary} />, tone: 'primary', label: 'Terminé' },
  mastered: { icon: <Award size={16} color={colors.success} />, tone: 'success', label: 'Maîtrisé' },
};

export default function PathScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data: activities, isLoading } = useActivities(id);
  const { data: paths } = usePaths(null);
  const { data: assessments } = useAssessments(null);
  const path = (paths ?? []).find((p) => p.id === id);
  const assessment = (assessments ?? []).find((a) => a.id === path?.assessmentId);
  const progress = computePathProgress(activities ?? []);
  const next = activities?.find((a) => a.status === 'available' || a.status === 'in_progress');

  return (
    <View style={[styles.safe, { paddingTop: insets.top }]}>
      <ScreenHeader
        title={assessment?.title ?? 'Parcours'}
        subtitle={assessment ? `Contrôle le ${new Date(assessment.assessmentDate).toLocaleDateString('fr-FR')}` : undefined}
      />
      <View style={styles.progressWrap}>
        <ProgressBar progress={progress.completedRatio} />
        <Text style={styles.progressText}>
          {Math.round(progress.completedRatio * 100)}% complété · {Math.round(progress.masteredRatio * 100)}% maîtrisé
        </Text>
      </View>

      {isLoading ? (
        <View style={styles.body}><SkeletonList rows={5} /></View>
      ) : (activities ?? []).length === 0 ? (
        <View style={styles.body}>
          <EmptyState title="Parcours vide" description="Les activités n'ont pas encore été générées." />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.timeline}>
          {(activities ?? []).map((activity, index) => (
            <ActivityNode
              key={activity.id}
              activity={activity}
              isLast={index === (activities ?? []).length - 1}
              onPress={() => {
                if (activity.status === 'locked') return;
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push(`/activity/${activity.id}`);
              }}
            />
          ))}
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

function ActivityNode({ activity, isLast, onPress }: { activity: LearningActivityRow; isLast: boolean; onPress: () => void }) {
  const meta = STATUS_META[activity.status];
  const locked = activity.status === 'locked';
  return (
    <View style={styles.nodeRow}>
      <View style={styles.nodeColumn}>
        <View style={[styles.nodeDot, locked && styles.nodeDotLocked]}>{meta.icon}</View>
        {!isLast ? <View style={[styles.connector, locked && styles.connectorLocked]} /> : null}
      </View>
      <Card onPress={locked ? undefined : onPress} style={{ flex: 1, marginBottom: space.lg, opacity: locked ? 0.6 : 1 }}>
        <View style={styles.activityRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.activityTitle}>{activity.title}</Text>
            <Text style={styles.activitySub}>
              Seuil de maîtrise : {activity.masteryGateScore}%
              {activity.bestScore > 0 ? ` · meilleur score : ${Math.round(activity.bestScore)}%` : ''}
            </Text>
          </View>
          <Badge label={meta.label} tone={meta.tone} />
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  progressWrap: { paddingHorizontal: space.xl, gap: space.sm },
  progressText: { ...typography.small, color: colors.textSecondary },
  body: { padding: space.xl },
  timeline: { padding: space.xl, paddingTop: space.lg },
  nodeRow: { flexDirection: 'row' },
  nodeColumn: { alignItems: 'center', width: 36 },
  nodeDot: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center',
  },
  nodeDotLocked: { backgroundColor: colors.surfaceSecondary },
  connector: { width: 2, flex: 1, backgroundColor: colors.border, marginVertical: 4 },
  connectorLocked: { backgroundColor: colors.surfaceSecondary },
  activityRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  activityTitle: { ...typography.bodyMedium, color: colors.textPrimary, fontWeight: '600' },
  activitySub: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  footer: { paddingHorizontal: space.xl },
});

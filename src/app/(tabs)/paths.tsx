import React from 'react';
import { View, Text, StyleSheet, FlatList } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '@/store/auth-store';
import { useAssessments, usePaths } from '@/hooks/use-queries';
import { computePathProgress } from '@/services/paths';
import { useActivities } from '@/hooks/use-queries';
import { colors, typography, space } from '@/theme';
import { Card, Badge, EmptyState, SkeletonList, ProgressBar } from '@/components/ui';
import type { LearningPath } from '@/types/models';

function daysUntil(dateIso: string): number {
  return Math.ceil((new Date(dateIso).getTime() - Date.now()) / 86_400_000);
}

export default function PathsScreen() {
  const router = useRouter();
  const userId = useAuthStore((s) => s.userId);
  const { data: paths, isLoading } = usePaths(userId);
  const { data: assessments } = useAssessments(userId);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Mes parcours</Text>
      </View>
      {isLoading ? (
        <View style={styles.body}>
          <SkeletonList rows={4} />
        </View>
      ) : (paths ?? []).length === 0 ? (
        <View style={styles.body}>
          <EmptyState
            title="Aucun parcours"
            description="Créez un contrôle depuis une matière : Reviza génère un parcours de révision adapté à vos disponibilités."
            actionLabel="Voir mes cours"
            onAction={() => router.push('/(tabs)/courses')}
          />
        </View>
      ) : (
        <FlatList
          data={paths ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const assessment = (assessments ?? []).find((a) => a.id === item.assessmentId);
            return <PathCard path={item} title={assessment?.title ?? 'Parcours'} date={assessment?.assessmentDate} onPress={() => router.push(`/path/${item.id}`)} />;
          }}
        />
      )}
    </SafeAreaView>
  );
}

function PathCard({ path, title, date, onPress }: { path: LearningPath; title: string; date?: string; onPress: () => void }) {
  const { data: activities } = useActivities(path.id);
  const progress = computePathProgress(activities ?? []);
  return (
    <Card onPress={onPress} style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.cardTitle}>{title}</Text>
        <Badge label={path.status === 'completed' ? 'Terminé' : 'Actif'} tone={path.status === 'completed' ? 'success' : 'primary'} />
      </View>
      {date ? (
        <Text style={styles.cardText}>
          Contrôle le {new Date(date).toLocaleDateString('fr-FR')}
          {daysUntil(date) >= 0 ? ` — dans ${daysUntil(date)} jour(s)` : ' — passé'}
        </Text>
      ) : null}
      <ProgressBar progress={progress.completedRatio} />
      <Text style={styles.cardText}>
        {Math.round(progress.completedRatio * 100)}% complété · {Math.round(progress.masteredRatio * 100)}% maîtrisé
      </Text>
      {path.plan.warning ? (
        <Text style={styles.warning}>{path.plan.warning}</Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: space.xl, paddingTop: space.xl, paddingBottom: space.lg },
  title: { ...typography.h1, color: colors.textPrimary },
  body: { padding: space.xl },
  list: { padding: space.xl, gap: space.md },
  card: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { ...typography.h3, color: colors.textPrimary, flex: 1 },
  cardText: { ...typography.small, color: colors.textSecondary },
  warning: { ...typography.caption, color: colors.warning },
});

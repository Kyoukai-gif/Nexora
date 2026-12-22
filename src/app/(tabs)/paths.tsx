import React from 'react';
import { View, Text, StyleSheet, FlatList } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '@/store/auth-store';
import { useAssessments, usePaths, useProfile, useSubjects, useActivities } from '@/hooks/use-queries';
import { computePathProgress } from '@/services/paths';
import { typography, space, useTheme } from '@/theme';
import { Card, Badge, EmptyState, SkeletonList, ProgressBar } from '@/components/ui';
import { NoviaHeader } from '@/components/novia/NoviaHeader';
import type { LearningPath } from '@/types/models';

function daysUntil(dateIso: string): number {
  return Math.ceil((new Date(dateIso).getTime() - Date.now()) / 86_400_000);
}

export default function PathsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const userId = useAuthStore((state) => state.userId);
  const { data: paths, isLoading, isError, refetch } = usePaths(userId);
  const { data: assessments } = useAssessments(userId);
  const { data: subjects } = useSubjects(userId);
  const { data: profile } = useProfile(userId);
  const firstName = profile?.displayName.trim().split(' ')[0];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <NoviaHeader />
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>Mes parcours</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {firstName ? `Bonjour ${firstName}. ` : ''}Ton prochain objectif commence ici.
        </Text>
      </View>
      {isLoading ? (
        <View style={styles.body}><SkeletonList rows={4} /></View>
      ) : isError ? (
        <View style={styles.body}>
          <EmptyState
            title="Impossible de charger tes parcours"
            description="Vérifie ta connexion et la configuration du service de données, puis réessaie."
            actionLabel="Réessayer"
            onAction={() => void refetch()}
          />
        </View>
      ) : (paths ?? []).length === 0 ? (
        <View style={styles.body}>
          <EmptyState
            title="Ton prochain objectif commence ici."
            description="Crée ton premier parcours à partir d’une matière et d’un contrôle à préparer."
            actionLabel="Créer mon premier parcours"
            onAction={() => router.push('/(tabs)/courses')}
          />
        </View>
      ) : (
        <FlatList
          data={paths ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const assessment = (assessments ?? []).find((candidate) => candidate.id === item.assessmentId);
            const subject = (subjects ?? []).find((candidate) => candidate.id === assessment?.subjectId);
            return (
              <PathCard
                path={item}
                title={assessment?.title ?? 'Parcours'}
                subjectName={subject?.name}
                date={assessment?.assessmentDate}
                targetGrade={assessment?.targetGrade}
                onPress={() => router.push(`/path/${item.id}`)}
              />
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

function PathCard({
  path,
  title,
  subjectName,
  date,
  targetGrade,
  onPress,
}: {
  path: LearningPath;
  title: string;
  subjectName?: string;
  date?: string;
  targetGrade?: number;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const { data: activities } = useActivities(path.id);
  const progress = computePathProgress(activities ?? []);
  const completed = path.status === 'completed';
  return (
    <Card onPress={onPress} accessibilityLabel={`Ouvrir le parcours ${title}`} style={styles.card}>
      <View style={styles.row}>
        <View style={styles.titleWrap}>
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>{title}</Text>
          {subjectName ? <Text style={[styles.cardText, { color: colors.textSecondary }]}>{subjectName}</Text> : null}
        </View>
        <Badge label={completed ? 'Terminé' : 'En cours'} tone={completed ? 'success' : 'primary'} />
      </View>
      {date ? (
        <Text style={[styles.cardText, { color: colors.textSecondary }]}>
          Contrôle le {new Date(date).toLocaleDateString('fr-FR')}
          {daysUntil(date) >= 0 ? ` — dans ${daysUntil(date)} jour(s)` : ' — date passée'}
        </Text>
      ) : null}
      <ProgressBar progress={progress.completedRatio} color={completed ? colors.success : colors.primary} />
      <View style={styles.progressRow}>
        <Text style={[styles.cardText, { color: colors.textSecondary }]}>
          {Math.round(progress.completedRatio * 100)}% complété · {Math.round(progress.masteredRatio * 100)}% maîtrisé
        </Text>
        {targetGrade !== undefined ? <Badge label={`Objectif ${targetGrade}/20`} tone="neutral" /> : null}
      </View>
      {path.plan.warning ? <Text style={[styles.warning, { color: colors.warning }]}>{path.plan.warning}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { paddingHorizontal: space.xl, paddingTop: space.xl, paddingBottom: space.lg },
  title: { ...typography.h1 },
  subtitle: { ...typography.body, marginTop: space.xs },
  body: { padding: space.xl },
  list: { padding: space.xl, paddingTop: 0, gap: space.md },
  card: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: space.md },
  titleWrap: { flex: 1, gap: 2 },
  cardTitle: { ...typography.h3 },
  cardText: { ...typography.small },
  progressRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  warning: { ...typography.caption },
});

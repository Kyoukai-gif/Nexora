import React, { useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { useAuthStore } from '@/store/auth-store';
import { useProfile } from '@/hooks/use-queries';
import * as statsService from '@/services/stats';
import { useQuery } from '@tanstack/react-query';
import { estimateGrade, type MasteryDatum } from '@/domain/grade-estimation';
import { colors, typography, radius, space, useTheme } from '@/theme';
import { Card, Badge, SkeletonList, EmptyState, ProgressBar } from '@/components/ui';
import { NoviaHeader } from '@/components/novia/NoviaHeader';

export default function StatsScreen() {
  const styles = useStatsStyles();
  const userId = useAuthStore((s) => s.userId);
  const { data: profile } = useProfile(userId);

  const analytics = useQuery({
    queryKey: ['analytics', userId],
    queryFn: () => statsService.listMastery(userId!),
    enabled: !!userId,
  });
  const sessions = useQuery({
    queryKey: ['stats-sessions', userId],
    queryFn: () => statsService.listSessions(userId!, 30),
    enabled: !!userId,
  });

  const mastery = analytics.data ?? [];
  const sessionRows = sessions.data ?? [];
  const totalMinutes = Math.round(sessionRows.reduce((total, session) => total + session.durationMs, 0) / 60_000);
  const activeDays = new Set(sessionRows.map((session) => session.startedAt.slice(0, 10))).size;
  const dailyAverage = activeDays > 0 ? Math.round(totalMinutes / activeDays) : 0;
  const questionsAnswered = sessionRows.reduce((total, session) => total + session.questionsAnswered, 0);
  const correctAnswers = sessionRows.reduce((total, session) => total + session.correctCount, 0);
  const accuracy = questionsAnswered > 0 ? Math.round((correctAnswers / questionsAnswered) * 100) : 0;
  const data: MasteryDatum[] = mastery.map((m) => ({
    conceptId: m.conceptId,
    weight: 1,
    masteryScore: m.state.score,
    attempts: m.state.attempts,
    lastReviewedAt: m.state.lastReviewedAt,
    errorCount: m.errorCount,
  }));
  const grade = useMemo(() => estimateGrade(data), [mastery]);

  const buckets = useMemo(() => {
    const b = { mastered: 0, acquired: 0, fragile: 0, unknown: 0 };
    for (const m of mastery) {
      if (m.state.level === 'mastered') b.mastered++;
      else if (m.state.level === 'acquired' || m.state.level === 'in_progress') b.acquired++;
      else if (m.state.level === 'fragile' || m.state.level === 'discovered') b.fragile++;
      else b.unknown++;
    }
    return b;
  }, [mastery]);

  if (analytics.isLoading) {
    return (
      <StatsContainer>
        <View style={styles.header}><Text style={styles.title}>Mes statistiques</Text></View>
        <View style={styles.body}><SkeletonList rows={4} /></View>
      </StatsContainer>
    );
  }

  if (analytics.isError) {
    return (
      <StatsContainer>
        <View style={styles.header}><Text style={styles.title}>Mes statistiques</Text></View>
        <View style={styles.body}>
          <EmptyState
            title="Statistiques indisponibles"
            description="Vérifie ta connexion et la configuration du service de données, puis réessaie."
            actionLabel="Réessayer"
            onAction={() => void analytics.refetch()}
          />
        </View>
      </StatsContainer>
    );
  }

  if (mastery.length === 0 && sessionRows.length === 0) {
    return (
      <StatsContainer>
        <View style={styles.header}><Text style={styles.title}>Mes statistiques</Text></View>
        <View style={styles.body}>
          <EmptyState
            title="Pas encore de données"
            description="Vos statistiques se construisent à partir de vos réponses réelles aux exercices."
          />
        </View>
      </StatsContainer>
    );
  }

  return (
    <StatsContainer>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Mes statistiques</Text>

        {mastery.length > 0 ? (
        <Card style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Niveau estimé</Text>
            <Badge
              label={
                grade.confidence === 'high' ? 'Confiance élevée' : grade.confidence === 'medium' ? 'Confiance moyenne' : 'Confiance faible'
              }
              tone={grade.confidence === 'high' ? 'success' : grade.confidence === 'medium' ? 'warning' : 'neutral'}
            />
          </View>
          <Text style={styles.gradeValue}>{grade.estimate.toFixed(1)} / 20</Text>
          <Text style={styles.cardText}>
            Intervalle : {grade.intervalLow.toFixed(1)} – {grade.intervalHigh.toFixed(1)}
          </Text>
          <Text style={styles.disclaimer}>
            Estimation indicative basée sur vos tentatives réelles. Elle ne garantit pas le résultat de l'évaluation.
          </Text>
        </Card>
        ) : null}

        <Card style={styles.card}>
          <Text style={styles.cardTitle}>Temps de révision</Text>
          <Text style={styles.gradeValue}>{totalMinutes} min</Text>
          <Text style={styles.cardText}>Moyenne : {dailyAverage} min par jour actif · {activeDays} jour(s) avec session</Text>
          {sessions.isError ? <Text style={styles.disclaimer}>L’historique du temps est momentanément indisponible.</Text> : null}
        </Card>

        <Card style={styles.card}>
          <Text style={styles.cardTitle}>Précision des réponses</Text>
          <Text style={styles.gradeValue}>{accuracy}%</Text>
          <Text style={styles.cardText}>{correctAnswers} bonne(s) réponse(s) sur {questionsAnswered} question(s) · {sessionRows.length} session(s)</Text>
        </Card>

        {sessionRows.length > 0 ? (
          <Card style={styles.card}>
            <Text style={styles.cardTitle}>Évolution récente</Text>
            <BarChart scores={sessionRows.map((session) => ({
              score: session.questionsAnswered > 0 ? (session.correctCount / session.questionsAnswered) * 100 : 0,
              level: 'in_progress',
            }))} />
            <Text style={styles.cardText}>Précision de chaque session enregistrée sur les 30 derniers jours.</Text>
          </Card>
        ) : null}

        <Card style={styles.card}>
          <Text style={styles.cardTitle}>Répartition des acquis</Text>
          <DonutChart counts={[buckets.mastered, buckets.acquired, buckets.fragile, buckets.unknown]} />
          <View style={styles.legend}>
            <LegendItem color={colors.success} label={`Maîtrisées (${buckets.mastered})`} />
            <LegendItem color={colors.primary} label={`En cours (${buckets.acquired})`} />
            <LegendItem color={colors.warning} label={`Fragiles (${buckets.fragile})`} />
            <LegendItem color={colors.surfaceSecondary} label={`Non commencées (${buckets.unknown})`} />
          </View>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.cardTitle}>Maîtrise par notion</Text>
          <BarChart scores={mastery.slice(0, 8).map((m) => ({ score: m.state.score, level: m.state.level }))} />
        </Card>

        {profile ? (
          <Card style={styles.card}>
            <Text style={styles.cardTitle}>Progression du compte</Text>
            <View style={{ gap: space.md }}>
              <ProgressBar progress={Math.min(1, profile.totalXp / 1000)} color={colors.accent} />
              <Text style={styles.cardText}>{profile.totalXp} XP · série de {profile.streakDays} jour(s)</Text>
            </View>
          </Card>
        ) : null}
      </ScrollView>
    </StatsContainer>
  );
}

function StatsContainer({ children }: { children: React.ReactNode }) {
  const styles = useStatsStyles();
  const { colors: themeColors } = useTheme();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: themeColors.background }]} edges={['top']}>
      <NoviaHeader />
      {children}
    </SafeAreaView>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  const styles = useStatsStyles();
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

function DonutChart({ counts }: { counts: number[] }) {
  const styles = useStatsStyles();
  const total = counts.reduce((a, b) => a + b, 0) || 1;
  const cx = 60;
  const cy = 60;
  const r = 44;
  const strokeW = 16;
  const segmentColors = [colors.success, colors.primary, colors.warning, colors.border];
  let accumulated = 0;
  const circumference = 2 * Math.PI * r;

  return (
    <View style={styles.donutWrap}>
      <Svg width={120} height={120}>
        {counts.map((c, i) => {
          const fraction = c / total;
          const dash = fraction * circumference;
          const offset = -accumulated * circumference;
          accumulated += fraction;
          return (
            <Circle
              key={i}
              cx={cx}
              cy={cy}
              r={r}
              stroke={segmentColors[i] ?? colors.border}
              strokeWidth={strokeW}
              fill="none"
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={offset + circumference / 4}
            />
          );
        })}
      </Svg>
      <View style={styles.donutCenter}>
        <Text style={styles.donutTotal}>{total}</Text>
        <Text style={styles.donutLabel}>notions</Text>
      </View>
    </View>
  );
}

function BarChart({ scores }: { scores: Array<{ score: number; level: string }> }) {
  const styles = useStatsStyles();
  const { width } = useWindowDimensions();
  const barW = 24;
  const gap = 12;
  const height = 100;
  const chartWidth = Math.max(120, Math.min(width - 64, scores.length * (barW + gap)));
  return (
    <View style={styles.barChart}>
      <Svg width={chartWidth} height={height + 20}>
        {scores.map((s, i) => {
          const h = (s.score / 100) * height;
          const color = s.level === 'mastered' ? colors.success : s.level === 'acquired' || s.level === 'in_progress' ? colors.primary : s.level === 'fragile' ? colors.warning : colors.border;
          return (
            <Rect key={i} x={i * (barW + gap)} y={height - h} width={barW} height={Math.max(2, h)} rx={4} fill={color} />
          );
        })}
      </Svg>
    </View>
  );
}

function useStatsStyles() {
  const { colors: themeColors } = useTheme();
  return useMemo(() => StyleSheet.create({
  safe: { flex: 1, backgroundColor: themeColors.background },
  header: { paddingHorizontal: space.xl, paddingTop: space.xl },
  container: { padding: space.xl, gap: space.lg },
  title: { ...typography.h1, color: themeColors.textPrimary, marginBottom: space.md },
  body: { padding: space.xl },
  card: { gap: space.md },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { ...typography.h3, color: themeColors.textPrimary },
  cardText: { ...typography.small, color: themeColors.textSecondary },
  gradeValue: { ...typography.display, color: themeColors.primary },
  disclaimer: { ...typography.caption, color: themeColors.textTertiary, fontStyle: 'italic' },
  donutWrap: { alignItems: 'center', justifyContent: 'center', marginVertical: space.md },
  donutCenter: { position: 'absolute', alignItems: 'center' },
  donutTotal: { ...typography.h2, color: themeColors.textPrimary },
  donutLabel: { ...typography.caption, color: themeColors.textSecondary },
  legend: { gap: space.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { ...typography.small, color: themeColors.textSecondary },
  barChart: { alignItems: 'flex-start' },
  }), [themeColors]);
}

import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/hooks/use-queries';
import * as exercisesService from '@/services/exercises';
import * as pathsService from '@/services/paths';
import { evaluate } from '@/features/exercises/evaluator';
import { AnswerInput } from '@/features/exercises/QuestionView';
import { useSessionStore } from '@/store/session-store';
import { toAppError } from '@/core/errors';
import { colors, typography, radius, space } from '@/theme';
import { Button, Card, Badge, ScreenHeader, ErrorBanner, SkeletonList, ProgressBar } from '@/components/ui';
import type { CorrectionResult, ExerciseType } from '@/domain/types';
import type { ExerciseQuestion, LearningActivityRow } from '@/types/models';

const ACTIVITY_TO_TYPES: Record<string, ExerciseType[]> = {
  guided_reading: ['flashcard'],
  comprehension_questions: ['mcq_single', 'short_answer'],
  memorization: ['cloze', 'matching'],
  flashcards: ['flashcard'],
  written_recall: ['open_question'],
  open_questions: ['open_question', 'short_answer'],
  application_exercise: ['mcq_multiple', 'problem_solving', 'chronological_order'],
  document_analysis: ['document_analysis'],
  targeted_review: ['true_false_justified', 'cloze'],
  delayed_recall: ['short_answer', 'reformulation'],
  mock_exam: ['mcq_single', 'open_question', 'cloze', 'true_false_justified'],
  final_validation: ['mcq_single', 'open_question'],
};

export default function ActivityScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<unknown>(null);
  const [correction, setCorrection] = useState<CorrectionResult | null>(null);
  const [aided, setAided] = useState(false);
  const [startedAt] = useState(Date.now());
  const [scores, setScores] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [finished, setFinished] = useState<{ score: number } | null>(null);

  const { data: activity } = useQuery({
    queryKey: ['activity', id],
    queryFn: () => pathsService.getActivity(id),
  });
  const activityRow: LearningActivityRow | undefined = activity ?? undefined;

  const { data: questions, isLoading } = useQuery({
    queryKey: ['questions', id],
    queryFn: () => exercisesService.listQuestionsForActivity(id),
  });

  const { data: allActivities } = useQuery({
    queryKey: queryKeys.activities(activityRow?.pathId ?? ''),
    queryFn: () => pathsService.listActivities(activityRow!.pathId),
    enabled: !!activityRow?.pathId,
  });

  const questionsList = questions ?? [];
  const current = questionsList[index];
  const begin = useSessionStore((s) => s.begin);
  const recordAnswerResult = useSessionStore((s) => s.recordAnswerResult);
  const endSession = useSessionStore((s) => s.end);

  useEffect(() => {
    if (activityRow) begin(activityRow.id, activityRow.pathId);
    return () => endSession();
  }, [activityRow?.id]);

  const ensureQuestions = async () => {
    if (!activityRow || questionsList.length > 0) return;
    setBusy(true);
    setError(null);
    try {
      const types = ACTIVITY_TO_TYPES[activityRow.kind] ?? ['mcq_single'];
      await exercisesService.requestGeneratedQuestions({
        activityId: activityRow.id,
        conceptIds: activityRow.conceptIds,
        count: 5,
        types,
        difficulty: 5,
      });
      qc.invalidateQueries({ queryKey: ['questions', id] });
    } catch (e) {
      setError(toAppError(e).userMessage);
    } finally {
      setBusy(false);
    }
  };

  const submitAnswer = async () => {
    if (!current) return;
    setBusy(true);
    setError(null);
    try {
      const result = evaluate({
        type: current.type,
        payload: current.payload,
        answer,
        aided,
      });
      setCorrection(result);
      setScores((prev) => [...prev, result.score]);
      recordAnswerResult(result.verdict !== 'incorrect');
      await exercisesService.recordAnswer({
        question: current,
        answer,
        correction: { ...result, conceptId: current.conceptId },
        aided,
        responseTimeMs: Date.now() - startedAt,
      });
      Haptics.notificationAsync(
        result.verdict === 'correct'
          ? Haptics.NotificationFeedbackType.Success
          : Haptics.NotificationFeedbackType.Warning,
      );
    } catch (e) {
      setError(toAppError(e).userMessage);
    } finally {
      setBusy(false);
    }
  };

  const nextQuestion = async () => {
    if (!activityRow) return;
    if (index + 1 < questionsList.length) {
      setIndex(index + 1);
      setAnswer(null);
      setCorrection(null);
      setAided(false);
      return;
    }
    setBusy(true);
    try {
      const avg = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
      await pathsService.updateActivityStatus(activityRow, allActivities ?? [], avg * 100);
      qc.invalidateQueries({ queryKey: queryKeys.activities(activityRow.pathId) });
      setFinished({ score: avg * 100 });
    } catch (e) {
      setError(toAppError(e).userMessage);
    } finally {
      setBusy(false);
    }
  };

  if (isLoading || !activityRow) {
    return (
      <View style={styles.safe}>
        <ScreenHeader title="Activité" />
        <View style={styles.body}><SkeletonList rows={3} /></View>
      </View>
    );
  }

  if (finished) {
    return (
      <View style={styles.safe}>
        <ScreenHeader title="Activité terminée" />
        <View style={styles.body}>
          <Card>
            <Text style={styles.finishTitle}>
              Score : {Math.round(finished.score)}%
            </Text>
            <Text style={styles.finishText}>
              {finished.score >= (activityRow?.masteryGateScore ?? 0)
                ? 'Critères de maîtrise atteints : la suite se débloque.'
                : 'Reprenez cette activité plus tard pour consolider : la maîtrise exige un rappel sans aide.'}
            </Text>
          </Card>
          <Button title="Retour au parcours" onPress={() => router.back()} style={{ marginTop: space.xl }} />
        </View>
      </View>
    );
  }

  if (questionsList.length === 0) {
    return (
      <View style={styles.safe}>
        <ScreenHeader title={activityRow.title} />
        <View style={styles.body}>
          {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}
          <Text style={styles.help}>
            Les exercices de cette activité sont générés à partir de vos documents. Générez-les puis répondez : chaque
            réponse met à jour votre niveau de maîtrise.
          </Text>
          <Button title="Générer les exercices" onPress={ensureQuestions} loading={busy} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.safe}>
      <ScreenHeader title={activityRow.title} subtitle={`Question ${index + 1} / ${questionsList.length}`} />
      <View style={styles.progressWrap}>
        <ProgressBar progress={(index + (correction ? 1 : 0)) / questionsList.length} />
      </View>
      <ScrollView contentContainerStyle={styles.container}>
        {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}
        {current ? (
          <>
            <Card>
              <View style={styles.promptRow}>
                <Badge label={typeLabel(current.type)} tone="primary" />
              </View>
              <Text style={styles.prompt}>{current.prompt}</Text>
              <AnswerInput
                type={current.type}
                prompt={current.prompt}
                payload={current.payload}
                answer={answer}
                onChange={(a) => setAnswer(a)}
              />
            </Card>

            {correction ? (
              <Card style={correction.verdict === 'correct' ? styles.correctCard : correction.verdict === 'partial' ? styles.partialCard : styles.wrongCard}>
                <Text style={styles.correctionTitle}>
                  {correction.verdict === 'correct' ? 'Correct' : correction.verdict === 'partial' ? 'Partiellement correct' : 'Incorrect'}
                </Text>
                {correction.matched.length > 0 ? (
                  <Text style={styles.correctionText}>Éléments corrects : {correction.matched.join(', ')}</Text>
                ) : null}
                {correction.missing.length > 0 ? (
                  <Text style={styles.correctionText}>Manquants : {correction.missing.join(', ')}</Text>
                ) : null}
                <Text style={styles.correctionText}>{correction.explanation}</Text>
                {aided ? (
                  <Text style={styles.aidedNote}>
                    Réponse obtenue avec la solution affichée : compte comme répétition, pas comme maîtrise autonome.
                  </Text>
                ) : null}
              </Card>
            ) : null}
          </>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.lg }]}>
        {correction === null ? (
          <View style={{ gap: space.sm }}>
            <Button title="Valider ma réponse" onPress={submitAnswer} loading={busy} disabled={answer === null || answer === ''} />
            <Button
              title="Voir la solution"
              variant="ghost"
              onPress={() => {
                if (!current) return;
                setAided(true);
                setCorrection(
                  evaluate({ type: current.type, payload: current.payload, answer: null, aided: true }),
                );
              }}
            />
          </View>
        ) : (
          <Button title={index + 1 < questionsList.length ? 'Question suivante' : 'Terminer'} onPress={nextQuestion} loading={busy} />
        )}
      </View>
    </View>
  );
}

function typeLabel(type: ExerciseType): string {
  const labels: Partial<Record<ExerciseType, string>> = {
    mcq_single: 'QCM',
    mcq_multiple: 'QCM multiple',
    cloze: 'Texte à trous',
    matching: 'Associations',
    chronological_order: 'Ordre chronologique',
    logical_order: 'Ordre logique',
    flashcard: 'Carte mémoire',
    true_false_justified: 'Vrai / Faux justifié',
    open_question: 'Question ouverte',
    short_answer: 'Réponse courte',
    reformulation: 'Reformulation',
    free_recall: 'Restitution libre',
    problem_solving: 'Résolution de problème',
    document_analysis: 'Analyse de document',
  };
  return labels[type] ?? 'Exercice';
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  body: { padding: space.xl, gap: space.lg },
  progressWrap: { paddingHorizontal: space.xl, marginBottom: space.md },
  container: { padding: space.xl, gap: space.lg },
  promptRow: { marginBottom: space.md, flexDirection: 'row' },
  prompt: { ...typography.h3, color: colors.textPrimary, marginBottom: space.lg },
  correctCard: { borderColor: colors.success, backgroundColor: colors.successSoft },
  partialCard: { borderColor: colors.warning, backgroundColor: colors.warningSoft },
  wrongCard: { borderColor: colors.error, backgroundColor: colors.errorSoft },
  correctionTitle: { ...typography.h3, color: colors.textPrimary, marginBottom: space.sm },
  correctionText: { ...typography.small, color: colors.textSecondary, marginTop: 4 },
  aidedNote: { ...typography.caption, color: colors.warning, marginTop: space.md, fontStyle: 'italic' },
  help: { ...typography.body, color: colors.textSecondary },
  finishTitle: { ...typography.h2, color: colors.primary, marginBottom: space.md },
  finishText: { ...typography.body, color: colors.textSecondary },
  footer: { paddingHorizontal: space.xl },
});

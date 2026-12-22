import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Animated } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from '@/utils/haptics';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/hooks/use-queries';
import * as exercisesService from '@/services/exercises';
import * as pathsService from '@/services/paths';
import { clearActivityProgress, loadActivityProgress, saveActivityProgress } from '@/services/progress';
import * as novasService from '@/services/novas';
import { evaluate } from '@/features/exercises/evaluator';
import { AnswerInput } from '@/features/exercises/QuestionView';
import { useSessionStore } from '@/store/session-store';
import { toAppError } from '@/core/errors';
import { typography, radius, space, useTheme, useReduceMotion } from '@/theme';
import { Button, Card, Badge, ScreenHeader, ErrorBanner, SkeletonList, ProgressBar } from '@/components/ui';
import type { CorrectionResult, ExerciseType } from '@/domain/types';
import type { ExerciseQuestion, LearningActivityRow } from '@/types/models';

const ACTIVITY_TO_TYPES: Record<string, ExerciseType[]> = {
  guided_reading: ['flashcard'],
  concept_explanation: ['flashcard', 'short_answer'],
  visual_explanation: ['diagram_identification', 'short_answer'],
  narrated_explanation: ['oral_explanation', 'short_answer'],
  synthesis: ['open_question', 'flashcard'],
  comprehension_questions: ['mcq_single', 'short_answer'],
  memorization: ['cloze', 'matching'],
  flashcards: ['flashcard'],
  written_recall: ['open_question'],
  spaced_recall: ['flashcard', 'short_answer'],
  mastery_check: ['mcq_single', 'cloze'],
  open_questions: ['open_question', 'short_answer'],
  application_exercise: ['mcq_multiple', 'problem_solving', 'chronological_order'],
  document_analysis: ['document_analysis'],
  timed_practice: ['problem_solving', 'open_question'],
  targeted_review: ['true_false_justified', 'cloze'],
  delayed_recall: ['short_answer', 'reformulation'],
  mechanism_analysis: ['problem_solving', 'open_question'],
  deepening_exercise: ['problem_solving', 'open_question'],
  reasoning_exercise: ['problem_solving', 'logical_order'],
  intermediate_questions: ['mcq_single', 'short_answer'],
  application_situations: ['problem_solving', 'chronological_order'],
  knowledge_assessment: ['mcq_single', 'open_question', 'problem_solving'],
  mock_exam: ['mcq_single', 'open_question', 'cloze', 'true_false_justified'],
  final_validation: ['mcq_single', 'open_question'],
};

const EXTENDED_ACTIVITIES = new Set([
  'open_questions',
  'application_exercise',
  'document_analysis',
  'timed_practice',
  'mechanism_analysis',
  'deepening_exercise',
  'reasoning_exercise',
  'intermediate_questions',
  'application_situations',
  'knowledge_assessment',
]);

const ADVANCED_ACTIVITIES = new Set([
  'mechanism_analysis',
  'deepening_exercise',
  'reasoning_exercise',
  'knowledge_assessment',
  'mock_exam',
]);

export default function ActivityScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const styles = useActivityStyles();
  const qc = useQueryClient();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [progressLoaded, setProgressLoaded] = useState(false);
  const [correction, setCorrection] = useState<CorrectionResult | null>(null);
  const [aided, setAided] = useState(false);
  const [startedAt] = useState(Date.now());
  const [scores, setScores] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [finished, setFinished] = useState<{ score: number } | null>(null);
  const [novasMessage, setNovasMessage] = useState<string | null>(null);
  const reduceMotion = useReduceMotion();
  const rewardAnimation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!novasMessage) return;
    if (reduceMotion) {
      rewardAnimation.setValue(1);
      return;
    }
    rewardAnimation.setValue(0);
    Animated.timing(rewardAnimation, { toValue: 1, duration: 300, useNativeDriver: true }).start();
  }, [novasMessage, reduceMotion, rewardAnimation]);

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
  const answer = current ? answers[current.id] ?? null : null;
  const updateAnswer = (value: unknown) => {
    if (!current) return;
    setAnswers((previous) => ({ ...previous, [current.id]: value }));
  };
  const begin = useSessionStore((s) => s.begin);
  const recordAnswerResult = useSessionStore((s) => s.recordAnswerResult);
  const endSession = useSessionStore((s) => s.end);

  useEffect(() => {
    if (activityRow) begin(activityRow.id, activityRow.pathId);
    return () => endSession();
  }, [activityRow?.id]);

  useEffect(() => {
    let active = true;
    void loadActivityProgress(id).then((progress) => {
      if (!active) return;
      if (progress) {
        setIndex(progress.index);
        setAnswers(progress.answers);
      }
      setProgressLoaded(true);
    }).catch(() => {
      if (active) setProgressLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (!progressLoaded) return;
    void saveActivityProgress({ activityId: id, index, answers }).catch(() => undefined);
  }, [id, index, answers, progressLoaded]);

  const ensureQuestions = async () => {
    if (!activityRow || questionsList.length > 0) return;
    setBusy(true);
    setError(null);
    try {
      const types = ACTIVITY_TO_TYPES[activityRow.kind] ?? ['mcq_single'];
      const generated = await exercisesService.requestGeneratedQuestions({
        activityId: activityRow.id,
        conceptIds: activityRow.conceptIds,
        count: activityRow.kind === 'mock_exam' ? 30 : EXTENDED_ACTIVITIES.has(activityRow.kind) ? 25 : 5,
        types,
        difficulty: ADVANCED_ACTIVITIES.has(activityRow.kind) ? 8 : EXTENDED_ACTIVITIES.has(activityRow.kind) ? 6 : 4,
      });
      if (generated.length === 0) {
        setError('Aucun exercice n’a pu être généré. Vérifie que les notions du cours ont bien été analysées.');
        return;
      }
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
      await qc.invalidateQueries({ queryKey: ['profile'] });
      await qc.invalidateQueries({ queryKey: ['achievements'] });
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
      setCorrection(null);
      setAided(false);
      return;
    }
    setBusy(true);
    try {
      const avg = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
      await pathsService.updateActivityStatus(activityRow, allActivities ?? [], avg * 100);
      try {
        const reward = await novasService.awardNovasForActivity(activityRow.id);
        setNovasMessage(reward.awarded ? `+10 Novas · solde confirmé : ${reward.balance}` : `Solde Novas : ${reward.balance}`);
        await qc.invalidateQueries({ queryKey: ['novas'] });
      } catch {
        setNovasMessage('Le gain de Novas est momentanément indisponible ; ta progression est néanmoins enregistrée.');
      }
      qc.invalidateQueries({ queryKey: queryKeys.activities(activityRow.pathId) });
      await clearActivityProgress(id);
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
            {novasMessage ? (
              <Animated.Text
                style={[
                  styles.aidedNote,
                  {
                    opacity: rewardAnimation,
                    transform: [{ translateY: rewardAnimation.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
                  },
                ]}
              >
                {novasMessage}
              </Animated.Text>
            ) : null}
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
                onChange={updateAnswer}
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

function useActivityStyles() {
  const { colors } = useTheme();
  return useMemo(() => StyleSheet.create({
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
  }), [colors]);
}

import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '@/store/auth-store';
import { useChapters, useLessons, useGeneratePath, useKnowledge, usePaths } from '@/hooks/use-queries';
import * as assessmentsService from '@/services/assessments';
import * as lessonsService from '@/services/lessons';
import { toAppError } from '@/core/errors';
import { canCreatePath } from '@/infrastructure/entitlements';
import { estimateWorkload } from '@/domain/scheduler';
import { colors, typography, radius, space } from '@/theme';
import { Button, TextField, ScreenHeader, ErrorBanner, Card, Badge, ProgressBar } from '@/components/ui';
import type { SchedulableConcept } from '@/domain/types';

const DAY_LABELS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

export default function NewAssessmentScreen() {
  const { subjectId } = useLocalSearchParams<{ subjectId: string }>();
  const userId = useAuthStore((s) => s.userId);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(1);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(new Date(Date.now() + 7 * 86_400_000));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [targetGrade, setTargetGrade] = useState(14);
  const [masteryTarget, setMasteryTarget] = useState<'discover' | 'understand' | 'apply' | 'master'>('apply');
  const [dailyMinutes, setDailyMinutes] = useState(45);
  const [sessionMinutes, setSessionMinutes] = useState(25);
  const [availableDays, setAvailableDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [restDays, setRestDays] = useState<string[]>([]);
  const [selectedLessons, setSelectedLessons] = useState<string[]>([]);
  const [lessonMeta, setLessonMeta] = useState<Record<string, SchedulableConcept>>({});
  const [submitting, setSubmitting] = useState(false);

  const { data: chapters } = useChapters(subjectId);
  const { data: paths } = usePaths(userId);
  const generatePath = useGeneratePath();

  const concepts = useMemo(
    () => Object.values(lessonMeta),
    [lessonMeta],
  );

  const totalMinutes = estimateWorkload(
    concepts.map((c) => ({ ...c, masteryScore: 0 })),
  );

  const toggleLesson = (lessonId: string) => {
    setSelectedLessons((prev) =>
      prev.includes(lessonId) ? prev.filter((l) => l !== lessonId) : [...prev, lessonId],
    );
  };

  const toggleDay = (day: number) => {
    setAvailableDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort(),
    );
  };

  const restDate = (offset: number) => {
    const d = new Date(date);
    d.setDate(d.getDate() - offset);
    return d.toISOString().slice(0, 10);
  };

  const toggleRestDay = (offset: number) => {
    const iso = restDate(offset);
    setRestDays((prev) => (prev.includes(iso) ? prev.filter((r) => r !== iso) : [...prev, iso]));
  };

  const submit = async () => {
    if (!userId || !title.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const lessonIds =
        selectedLessons.length > 0
          ? selectedLessons
          : Object.keys(lessonMeta).length > 0
            ? Object.keys(lessonMeta)
            : (chapters ?? []).flatMap(() => [] as string[]);
      const chapterIds = (chapters ?? []).map((c) => c.id);
      const assessment = await assessmentsService.createAssessment({
        userId,
        subjectId,
        title: title.trim(),
        assessmentDate: date.toISOString(),
        targetGrade,
        masteryTarget,
        dailyMinutes,
        sessionMinutes,
        availableDays: availableDays.map(String),
        restDays,
        notes: [],
        lessonIds,
        chapterIds,
      });

      const pathCount = (paths ?? []).filter((p) => p.status === 'active').length;
      if (!canCreatePath(pathCount, 'free')) {
        setError('Limite de parcours actifs atteinte pour votre plan. Passez à Plus pour en créer davantage.');
        setSubmitting(false);
        return;
      }

      await generatePath.mutateAsync({
        userId,
        assessmentId: assessment.id,
        concepts: concepts.map((c) => ({ ...c, masteryScore: 0 })),
        budget: {
          availableDays: availableDays.map(String),
          restDays,
          dailyMinutes,
          sessionMinutes,
          startDate: new Date().toISOString().slice(0, 10),
          assessmentDate: date.toISOString().slice(0, 10),
        },
        hasDocuments: true,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace('/(tabs)/paths');
    } catch (e) {
      setError(toAppError(e).userMessage);
    } finally {
      setSubmitting(false);
    }
  };

  const canNext = step === 1 ? title.trim().length > 0 && availableDays.length > 0 : true;

  return (
    <View style={[styles.safe, { paddingTop: insets.top }]}>
      <ScreenHeader title="Créer un contrôle" subtitle={`Étape ${step} sur 3`} />
      <View style={styles.progressWrap}>
        <ProgressBar progress={step / 3} />
      </View>
      <ScrollView contentContainerStyle={styles.container}>
        {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}

        {step === 1 ? (
          <>
            <TextField label="Nom du contrôle" placeholder="Contrôle — L'URSS de Staline" value={title} onChangeText={setTitle} />
            <Text style={styles.label}>Date du contrôle</Text>
            <Pressable onPress={() => setShowDatePicker(true)} style={styles.dateButton} accessibilityLabel="Choisir la date">
              <Text style={styles.dateText}>{date.toLocaleDateString('fr-FR')}</Text>
            </Pressable>
            {showDatePicker && (
              <DateTimePicker
                value={date}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(_e, d) => {
                  setShowDatePicker(Platform.OS === 'ios');
                  if (d) setDate(d);
                }}
              />
            )}
            <Text style={styles.label}>Leçons à réviser (optionnel — tout par défaut)</Text>
            {(chapters ?? []).map((chapter) => (
              <ChapterLessons
                key={chapter.id}
                chapterId={chapter.id}
                selectedLessons={selectedLessons}
                onToggle={(lessonId, meta) => {
                  toggleLesson(lessonId);
                  setLessonMeta((prev) => {
                    const next = { ...prev };
                    if (prev[lessonId]) delete next[lessonId];
                    else next[lessonId] = meta;
                    return next;
                  });
                }}
              />
            ))}
            {(chapters ?? []).length === 0 ? (
              <Text style={styles.help}>Ajoutez d'abord des chapitres et des leçons avec documents.</Text>
            ) : null}
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Text style={styles.label}>Note visée : {targetGrade}/20</Text>
            <View style={styles.chips}>
              {[10, 12, 14, 16, 18, 20].map((g) => (
                <Chip key={g} label={`${g}`} active={targetGrade === g} onPress={() => setTargetGrade(g)} />
              ))}
            </View>
            <Text style={styles.label}>Niveau de maîtrise visé</Text>
            <View style={styles.chips}>
              {([['discover', 'Découvrir'], ['understand', 'Comprendre'], ['apply', 'Appliquer'], ['master', 'Maîtriser']] as const).map(([value, label]) => (
                <Chip key={value} label={label} active={masteryTarget === value} onPress={() => setMasteryTarget(value)} />
              ))}
            </View>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <Text style={styles.label}>Temps par jour disponible : {dailyMinutes} min</Text>
            <View style={styles.chips}>
              {[20, 30, 45, 60, 90].map((m) => (
                <Chip key={m} label={`${m} min`} active={dailyMinutes === m} onPress={() => setDailyMinutes(m)} />
              ))}
            </View>
            <Text style={styles.label}>Durée d'une session : {sessionMinutes} min</Text>
            <View style={styles.chips}>
              {[15, 25, 40, 60].map((m) => (
                <Chip key={m} label={`${m} min`} active={sessionMinutes === m} onPress={() => setSessionMinutes(m)} />
              ))}
            </View>
            <Text style={styles.label}>Jours disponibles</Text>
            <View style={styles.chips}>
              {DAY_LABELS.map((label, day) => (
                <Chip key={day} label={label} active={availableDays.includes(day)} onPress={() => toggleDay(day)} />
              ))}
            </View>
            <Text style={styles.label}>Jours de repos proches du contrôle</Text>
            <View style={styles.chips}>
              {[1, 2, 3, 4, 5, 6, 7].map((offset) => (
                <Chip key={offset} label={restDate(offset).slice(5)} active={restDays.includes(restDate(offset))} onPress={() => toggleRestDay(offset)} />
              ))}
            </View>
            <Card style={{ marginTop: space.xl }}>
              <Text style={styles.cardTitle}>Récapitulatif</Text>
              <Text style={styles.help}>
                Charge estimée : ~{totalMinutes} min sur {concepts.length} leçon(s).{'\n'}
                {concepts.length === 0
                  ? 'Aucune leçon : créez des leçons avec documents avant de générer un parcours.'
                  : `Jours de travail : ${availableDays.length} · sessions de ${sessionMinutes} min.`}
              </Text>
            </Card>
          </>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.lg }]}>
        {step > 1 ? (
          <Button title="Retour" variant="secondary" onPress={() => setStep(step - 1)} style={{ flex: 1 }} />
        ) : null}
        {step < 3 ? (
          <Button title="Continuer" onPress={() => canNext && setStep(step + 1)} disabled={!canNext} style={{ flex: 1 }} />
        ) : (
          <Button title="Générer le parcours" onPress={submit} loading={submitting} disabled={concepts.length === 0} style={{ flex: 1 }} />
        )}
      </View>
    </View>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[styles.chip, active && styles.chipActive]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

function ChapterLessons({
  chapterId,
  selectedLessons,
  onToggle,
}: {
  chapterId: string;
  selectedLessons: string[];
  onToggle: (lessonId: string, meta: SchedulableConcept) => void;
}) {
  const { data: lessons } = useLessons(chapterId);
  if (!lessons || lessons.length === 0) return null;
  return (
    <View>
      {lessons.map((lesson) => {
        const selected = selectedLessons.includes(lesson.id);
        const meta: SchedulableConcept = {
          conceptId: lesson.id,
          label: lesson.title,
          weight: 3,
          difficulty: lesson.difficulty,
          estimatedMinutes: lesson.estimatedMinutes,
          masteryScore: 0,
          prerequisites: lesson.prerequisites,
        };
        return (
          <Pressable
            key={lesson.id}
            onPress={() => onToggle(lesson.id, meta)}
            style={[styles.checkRow, selected && styles.checkRowActive]}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: selected }}
          >
            <Text style={styles.checkText}>{lesson.title}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  progressWrap: { paddingHorizontal: space.xl, marginBottom: space.lg },
  container: { padding: space.xl, paddingBottom: space.xxxl },
  label: { ...typography.caption, color: colors.textSecondary, marginTop: space.lg, marginBottom: space.sm },
  dateButton: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    height: 50,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
  },
  dateText: { ...typography.body, color: colors.textPrimary },
  checkRow: {
    padding: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: space.sm,
  },
  checkRowActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  checkText: { ...typography.body, color: colors.textPrimary },
  help: { ...typography.small, color: colors.textSecondary, marginTop: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  chipActive: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  chipText: { ...typography.bodyMedium, color: colors.textSecondary },
  chipTextActive: { color: colors.primary, fontWeight: '600' },
  cardTitle: { ...typography.h3, color: colors.textPrimary, marginBottom: space.sm },
  footer: { flexDirection: 'row', gap: space.md, paddingHorizontal: space.xl },
});

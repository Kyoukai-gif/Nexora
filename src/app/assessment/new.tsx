import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as Haptics from '@/utils/haptics';
import { useAuthStore } from '@/store/auth-store';
import { useSubjectLessons, useGeneratePath, usePaths, useSubscription } from '@/hooks/use-queries';
import * as assessmentsService from '@/services/assessments';
import { toAppError } from '@/core/errors';
import { canCreatePath, type Plan } from '@/infrastructure/entitlements';
import { estimateWorkload } from '@/domain/scheduler';
import { radius, space, typography, useTheme } from '@/theme';
import { Button, TextField, ScreenHeader, ErrorBanner, Card, Badge, ProgressBar, SkeletonList } from '@/components/ui';

const DAY_LABELS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const TOTAL_STEPS = 7;

export default function NewAssessmentScreen() {
  const { subjectId } = useLocalSearchParams<{ subjectId: string }>();
  const userId = useAuthStore((state) => state.userId);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [step, setStep] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(new Date(Date.now() + 7 * 86_400_000));
  const [dateInput, setDateInput] = useState(date.toISOString().slice(0, 10));
  const [dateValid, setDateValid] = useState(true);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [targetGrade, setTargetGrade] = useState(14);
  const [difficulty, setDifficulty] = useState(5);
  const [masteryTarget, setMasteryTarget] = useState<'discover' | 'understand' | 'apply' | 'master'>('apply');
  const [dailyMinutes, setDailyMinutes] = useState(45);
  const [sessionMinutes, setSessionMinutes] = useState(25);
  const [availableDays, setAvailableDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [restDays, setRestDays] = useState<string[]>([]);
  const [selectedLessons, setSelectedLessons] = useState<string[]>([]);
  const [instructions, setInstructions] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { data: lessons, isLoading: loadingLessons } = useSubjectLessons(subjectId);
  const { data: paths } = usePaths(userId);
  const { data: subscription } = useSubscription(userId);
  const generatePath = useGeneratePath();
  const selectedRows = useMemo(
    () => (lessons ?? []).filter((lesson) => selectedLessons.includes(lesson.id)),
    [lessons, selectedLessons],
  );
  const concepts = useMemo(
    () => selectedRows.map((lesson) => ({
      conceptId: lesson.id,
      label: lesson.title,
      weight: 3,
      difficulty: lesson.difficulty,
      estimatedMinutes: lesson.estimatedMinutes,
      masteryScore: 0,
      prerequisites: lesson.prerequisites,
    })),
    [selectedRows],
  );
  const totalMinutes = estimateWorkload(concepts);

  const toggleLesson = (lessonId: string) => {
    setSelectedLessons((previous) => previous.includes(lessonId) ? previous.filter((id) => id !== lessonId) : [...previous, lessonId]);
  };
  const toggleDay = (day: number) => {
    setAvailableDays((previous) => previous.includes(day) ? previous.filter((item) => item !== day) : [...previous, day].sort());
  };
  const updateDate = (value: Date) => {
    setDate(value);
    setDateInput(value.toISOString().slice(0, 10));
    setDateValid(true);
  };
  const updateDateInput = (value: string) => {
    setDateInput(value);
    const parsed = new Date(`${value}T00:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(parsed.getTime())) {
      setDateValid(false);
      return;
    }
    setDate(parsed);
    setDateValid(true);
  };
  const restDate = (offset: number) => {
    const value = new Date(date);
    value.setDate(value.getDate() - offset);
    return value.toISOString().slice(0, 10);
  };
  const toggleRestDay = (offset: number) => {
    const iso = restDate(offset);
    setRestDays((previous) => previous.includes(iso) ? previous.filter((item) => item !== iso) : [...previous, iso]);
  };

  const canContinue = step === 1
    ? selectedRows.length > 0
    : step === 2
      ? title.trim().length > 0
      : step === 3
        ? dateValid
        : step === 4
        ? availableDays.length > 0
        : true;

  const submit = async () => {
    if (!userId || !title.trim() || selectedRows.length === 0) return;
    setSubmitting(true);
    setError(null);
    let createdAssessmentId: string | null = null;
    try {
      const currentPlan = (subscription?.plan ?? 'free') as Plan;
      const pathCount = (paths ?? []).filter((path) => path.status === 'active').length;
      if (!canCreatePath(pathCount, currentPlan)) {
        setError('Limite de parcours actifs atteinte pour votre offre. Passez à Pro pour en créer davantage.');
        return;
      }
      const assessment = await assessmentsService.createAssessment({
        userId,
        subjectId,
        title: title.trim(),
        assessmentDate: date.toISOString(),
        targetGrade,
        difficulty,
        masteryTarget,
        dailyMinutes,
        sessionMinutes,
        availableDays: availableDays.map(String),
        restDays,
        notes: instructions.trim() ? [instructions.trim()] : [],
        lessonIds: selectedRows.map((lesson) => lesson.id),
        chapterIds: selectedRows.map((lesson) => lesson.chapterId),
      });
      createdAssessmentId = assessment.id;
      const path = await generatePath.mutateAsync({
        userId,
        assessmentId: assessment.id,
        concepts,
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
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace(`/path/${path.id}`);
    } catch (cause) {
      if (createdAssessmentId) {
        await assessmentsService.deleteAssessment(createdAssessmentId).catch(() => undefined);
      }
      setError(toAppError(cause).userMessage);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.safe, { paddingTop: insets.top, backgroundColor: colors.background }]}>
      <ScreenHeader title="Créer un contrôle" subtitle={`Étape ${step} sur ${TOTAL_STEPS}`} />
      <View style={styles.progressWrap}><ProgressBar progress={step / TOTAL_STEPS} /></View>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}

        {step === 1 ? (
          <>
            <Text style={[styles.title, { color: colors.textPrimary }]}>Quels cours veux-tu réviser ?</Text>
            <Text style={[styles.help, { color: colors.textSecondary }]}>Sélectionne au moins une leçon. Les autres resteront disponibles plus tard.</Text>
            {loadingLessons ? <SkeletonList rows={3} /> : null}
            {!loadingLessons && (lessons ?? []).length === 0 ? (
              <Card><Text style={[styles.help, { color: colors.textSecondary }]}>Ajoute d’abord des chapitres et des leçons avec documents depuis cette matière.</Text></Card>
            ) : null}
            {(lessons ?? []).map((lesson) => (
              <LessonRow key={lesson.id} title={lesson.title} difficulty={lesson.difficulty} selected={selectedLessons.includes(lesson.id)} onToggle={() => toggleLesson(lesson.id)} />
            ))}
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Text style={[styles.title, { color: colors.textPrimary }]}>Comment appelles-tu ce contrôle ?</Text>
            <TextField label="Nom du contrôle" placeholder="Contrôle — L’URSS de Staline" value={title} onChangeText={setTitle} autoFocus />
          </>
        ) : null}

        {step === 3 ? (
          <>
            <Text style={[styles.title, { color: colors.textPrimary }]}>Quand auras-tu ce contrôle ?</Text>
            {Platform.OS === 'web' ? (
              <TextField
                label="Date du contrôle (AAAA-MM-JJ)"
                value={dateInput}
                onChangeText={updateDateInput}
                placeholder="2026-12-31"
                error={!dateValid ? 'Saisis une date valide au format AAAA-MM-JJ.' : undefined}
              />
            ) : (
              <>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Date du contrôle</Text>
                <Pressable onPress={() => setShowDatePicker(true)} style={[styles.dateButton, { backgroundColor: colors.surface, borderColor: colors.border }]} accessibilityLabel="Choisir la date">
                  <Text style={[styles.dateText, { color: colors.textPrimary }]}>{date.toLocaleDateString('fr-FR')}</Text>
                </Pressable>
                {showDatePicker ? (
                  <DateTimePicker
                    value={date}
                    mode="date"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onChange={(_event, value) => {
                      setShowDatePicker(Platform.OS === 'ios');
                      if (value) updateDate(value);
                    }}
                  />
                ) : null}
              </>
            )}
          </>
        ) : null}

        {step === 4 ? (
          <>
            <Text style={[styles.title, { color: colors.textPrimary }]}>Combien de temps as-tu chaque jour ?</Text>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Temps quotidien : {dailyMinutes} min</Text>
            <View style={styles.chips}>
              {[20, 30, 45, 60, 90].map((minutes) => <Chip key={minutes} label={`${minutes} min`} active={dailyMinutes === minutes} onPress={() => setDailyMinutes(minutes)} />)}
            </View>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Durée d’une session : {sessionMinutes} min</Text>
            <View style={styles.chips}>
              {[15, 25, 40, 60].map((minutes) => <Chip key={minutes} label={`${minutes} min`} active={sessionMinutes === minutes} onPress={() => setSessionMinutes(minutes)} />)}
            </View>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Jours disponibles</Text>
            <View style={styles.chips}>
              {DAY_LABELS.map((label, day) => <Chip key={day} label={label} active={availableDays.includes(day)} onPress={() => toggleDay(day)} />)}
            </View>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Jours de repos proches du contrôle</Text>
            <View style={styles.chips}>
              {[1, 2, 3, 4, 5, 6, 7].map((offset) => <Chip key={offset} label={restDate(offset).slice(5)} active={restDays.includes(restDate(offset))} onPress={() => toggleRestDay(offset)} />)}
            </View>
          </>
        ) : null}

        {step === 5 ? (
          <>
            <Text style={[styles.title, { color: colors.textPrimary }]}>Quelle note vises-tu ?</Text>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Note cible : {targetGrade}/20</Text>
            <View style={styles.chips}>
              {[10, 12, 14, 16, 18, 20].map((grade) => <Chip key={grade} label={`${grade}`} active={targetGrade === grade} onPress={() => setTargetGrade(grade)} />)}
            </View>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Niveau de maîtrise visé</Text>
            <View style={styles.chips}>
              {([['discover', 'Découvrir'], ['understand', 'Comprendre'], ['apply', 'Appliquer'], ['master', 'Maîtriser']] as const).map(([value, label]) => (
                <Chip key={value} label={label} active={masteryTarget === value} onPress={() => setMasteryTarget(value)} />
              ))}
            </View>
          </>
        ) : null}

        {step === 6 ? (
          <>
            <Text style={[styles.title, { color: colors.textPrimary }]}>Quelle est la difficulté estimée ?</Text>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Difficulté : {difficulty}/10</Text>
            <View style={styles.chips}>
              {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => <Chip key={value} label={`${value}`} active={difficulty === value} onPress={() => setDifficulty(value)} />)}
            </View>
            <TextField label="Instructions facultatives" placeholder="Précise les notions ou la forme du contrôle…" value={instructions} onChangeText={setInstructions} multiline />
          </>
        ) : null}

        {step === 7 ? (
          <Card style={styles.recap}>
            <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>Novia prépare ton parcours.</Text>
            <Text style={[styles.help, { color: colors.textSecondary }]}>
              {title}{'\n'}Contrôle le {date.toLocaleDateString('fr-FR')}{'\n'}
              {selectedRows.length} leçon(s) · {dailyMinutes} min/jour · objectif {targetGrade}/20 · difficulté {difficulty}/10{'\n'}
              Charge estimée : ~{totalMinutes} min.
            </Text>
            {instructions ? <Text style={[styles.help, { color: colors.textSecondary }]}>Instructions : {instructions}</Text> : null}
            <Badge label="Génération serveur" tone="primary" />
          </Card>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.lg }]}>
        {step > 1 ? <Button title="Retour" variant="secondary" onPress={() => setStep((value) => value - 1)} style={styles.footerButton} /> : null}
        {step < TOTAL_STEPS ? (
          <Button title="Continuer" onPress={() => canContinue && setStep((value) => value + 1)} disabled={!canContinue} style={styles.footerButton} />
        ) : (
          <Button title="Générer le parcours" onPress={() => void submit()} loading={submitting || generatePath.isPending} disabled={selectedRows.length === 0} style={styles.footerButton} />
        )}
      </View>
    </View>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[styles.chip, { backgroundColor: active ? colors.primarySoft : colors.surface, borderColor: active ? colors.primary : colors.border }]}
    >
      <Text style={[styles.chipText, { color: active ? colors.primaryPressed : colors.textSecondary }]}>{label}</Text>
    </Pressable>
  );
}

function LessonRow({ title, difficulty, selected, onToggle }: { title: string; difficulty: number; selected: boolean; onToggle: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityLabel={`Sélectionner ${title}`}
      accessibilityState={{ checked: selected }}
      style={[styles.lessonRow, { backgroundColor: selected ? colors.primarySoft : colors.surface, borderColor: selected ? colors.primary : colors.border }]}
    >
      <View style={styles.lessonText}>
        <Text style={[styles.lessonTitle, { color: colors.textPrimary }]}>{title}</Text>
        <Text style={[styles.lessonMeta, { color: colors.textSecondary }]}>Difficulté {difficulty}/10 · leçon de cours</Text>
      </View>
      <Text style={[styles.check, { color: selected ? colors.primary : colors.textTertiary }]}>{selected ? '✓' : '+'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  progressWrap: { paddingHorizontal: space.xl, marginBottom: space.lg },
  container: { padding: space.xl, paddingBottom: space.xxxl },
  title: { ...typography.h2, marginBottom: space.lg },
  label: { ...typography.caption, marginTop: space.lg, marginBottom: space.sm },
  help: { ...typography.small, marginBottom: space.lg },
  dateButton: { borderWidth: 1, borderRadius: radius.small, minHeight: 50, justifyContent: 'center', paddingHorizontal: space.lg },
  dateText: { ...typography.body },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { paddingHorizontal: space.lg, paddingVertical: space.sm, borderRadius: radius.pill, borderWidth: 1 },
  chipText: { ...typography.small, fontWeight: '600' },
  lessonRow: { minHeight: 64, borderRadius: radius.small, borderWidth: 1, padding: space.lg, marginBottom: space.sm, flexDirection: 'row', alignItems: 'center', gap: space.md },
  lessonText: { flex: 1, gap: 4 },
  lessonTitle: { ...typography.bodyMedium, fontWeight: '600' },
  lessonMeta: { ...typography.caption },
  check: { ...typography.h2 },
  recap: { gap: space.lg, borderRadius: radius.card },
  cardTitle: { ...typography.h2 },
  footer: { flexDirection: 'row', gap: space.md, paddingHorizontal: space.xl },
  footerButton: { flex: 1 },
});

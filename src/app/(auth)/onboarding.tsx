import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { toAppError } from '@/core/errors';
import {
  EMPTY_ONBOARDING_ANSWERS,
  loadOnboardingAnswers,
  saveOnboardingAnswers,
  type OnboardingAnswers,
} from '@/services/onboarding';
import { radius, space, typography, useTheme } from '@/theme';
import { Button, ProgressBar, TextField, ErrorBanner } from '@/components/ui';

type StepKey = keyof OnboardingAnswers;
type Step = {
  key: StepKey;
  title: string;
  description: string;
  kind: 'text' | 'options';
  required?: boolean;
  multiple?: boolean;
  options?: Array<{ value: string | number; label: string }>;
  numeric?: boolean;
};

const STEPS: Step[] = [
  { key: 'firstName', title: 'Comment t’appelles-tu ?', description: 'Novia utilisera ton prénom pour personnaliser ton espace.', kind: 'text', required: true },
  { key: 'className', title: 'Dans quelle classe es-tu ?', description: 'Cela nous aide à adapter le niveau des explications.', kind: 'options', required: true, options: ['Collège', 'Seconde', 'Première', 'Terminale', 'Autre'].map((value) => ({ value, label: value })) },
  { key: 'objectives', title: 'Quels sont tes objectifs ?', description: 'Tu peux choisir plusieurs réponses.', kind: 'options', multiple: true, options: ['Réussir un contrôle', 'Améliorer ma moyenne', 'Mieux organiser mes révisions'].map((value) => ({ value, label: value })) },
  { key: 'favoriteSubjects', title: 'Quelles matières affectionnes-tu ?', description: 'Cette information est facultative.', kind: 'text' },
  { key: 'difficultSubjects', title: 'Quelles matières sont difficiles pour toi ?', description: 'Novia leur consacrera une attention particulière.', kind: 'text' },
  { key: 'dailyMinutes', title: 'Combien de temps as-tu chaque jour ?', description: 'Choisis un rythme réaliste et durable.', kind: 'options', options: [20, 30, 45, 60, 90].map((value) => ({ value, label: `${value} min` })) },
  { key: 'preferredMoment', title: 'Quand préfères-tu réviser ?', description: 'Choisis ton moment favori de la journée.', kind: 'options', options: ['Matin', 'Après-midi', 'Soir'].map((value) => ({ value, label: value })) },
  { key: 'learningPreferences', title: 'Comment apprends-tu le mieux ?', description: 'Tu peux choisir plusieurs formats.', kind: 'options', multiple: true, options: ['Explications', 'Exercices', 'Cartes mémoire'].map((value) => ({ value, label: value })) },
  { key: 'currentAverage', title: 'Quelle est ta moyenne actuelle ?', description: 'Une estimation sur 20 est suffisante.', kind: 'text', numeric: true },
  { key: 'targetAverage', title: 'Quelle moyenne vises-tu ?', description: 'Ton objectif peut évoluer avec ta progression.', kind: 'text', numeric: true },
  { key: 'organization', title: 'Comment organises-tu ton travail ?', description: 'Cela nous aide à construire ton programme.', kind: 'options', options: ['Planifié', 'Flexible', 'Besoin d’aide'].map((value) => ({ value, label: value })) },
  { key: 'motivation', title: 'Qu’est-ce qui te motive ?', description: 'Dernière question, cette réponse est facultative.', kind: 'text' },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<OnboardingAnswers>(EMPTY_ONBOARDING_ANSWERS);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const step = STEPS[stepIndex]!;

  useEffect(() => {
    void loadOnboardingAnswers().then((saved) => {
      if (saved) setAnswers(saved);
    }).catch(() => undefined);
  }, []);

  const currentValue = answers[step.key];
  const isAnswered = step.required
    ? Array.isArray(currentValue)
      ? currentValue.length > 0
      : String(currentValue ?? '').trim().length > 0
    : true;

  const updateValue = (value: string | number | string[]) => {
    setAnswers((previous) => ({ ...previous, [step.key]: value }));
  };

  const toggleOption = (option: string | number) => {
    if (!step.multiple) {
      updateValue(option);
      return;
    }
    const current = Array.isArray(currentValue) ? currentValue.map(String) : [];
    const value = String(option);
    updateValue(current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
  };

  const next = async () => {
    if (!isAnswered || saving) return;
    if (stepIndex < STEPS.length - 1) {
      setStepIndex((index) => index + 1);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveOnboardingAnswers(answers);
      router.push({ pathname: '/(auth)/register', params: { firstName: answers.firstName.trim() } });
    } catch (cause) {
      setError(toAppError(cause).userMessage);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.brand, { color: colors.primary }]}>Novia</Text>
        <Text style={[styles.counter, { color: colors.textSecondary }]}>{stepIndex + 1} / {STEPS.length}</Text>
      </View>
      <View style={styles.progress}><ProgressBar progress={(stepIndex + 1) / STEPS.length} /></View>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}
        <Text style={[styles.title, { color: colors.textPrimary }]}>{step.title}</Text>
        <Text style={[styles.description, { color: colors.textSecondary }]}>{step.description}</Text>
        {step.kind === 'text' ? (
          <TextField
            label={step.title}
            value={typeof currentValue === 'string' ? currentValue : ''}
            onChangeText={updateValue}
            keyboardType={step.numeric ? 'numeric' : 'default'}
            placeholder={step.numeric ? 'Ex. 14' : 'Ta réponse'}
            autoFocus
          />
        ) : (
          <View style={styles.options}>
            {(step.options ?? []).map((option) => {
              const selected = step.multiple
                ? Array.isArray(currentValue) && currentValue.map(String).includes(String(option.value))
                : String(currentValue ?? '') === String(option.value);
              return (
                <Pressable
                  key={String(option.value)}
                  onPress={() => toggleOption(option.value)}
                  accessibilityRole={step.multiple ? 'checkbox' : 'button'}
                  accessibilityState={{ checked: step.multiple ? selected : undefined, selected }}
                  style={[
                    styles.option,
                    {
                      backgroundColor: selected ? colors.primarySoft : colors.surface,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.optionText, { color: selected ? colors.primaryPressed : colors.textPrimary }]}>{option.label}</Text>
                  {selected ? <Text style={[styles.check, { color: colors.primary }]}>✓</Text> : null}
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
      <View style={styles.footer}>
        {stepIndex > 0 ? (
          <Button title="Retour" variant="secondary" onPress={() => setStepIndex((index) => index - 1)} style={styles.footerButton} />
        ) : null}
        <Button
          title={stepIndex === STEPS.length - 1 ? 'Créer mon espace' : 'Continuer'}
          onPress={() => void next()}
          loading={saving}
          disabled={!isAnswered}
          style={styles.footerButton}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.xl, paddingTop: space.lg },
  brand: { ...typography.h2, fontWeight: '700' },
  counter: { ...typography.caption },
  progress: { paddingHorizontal: space.xl, paddingTop: space.lg },
  container: { padding: space.xl, paddingBottom: space.xxxl, flexGrow: 1 },
  title: { ...typography.h1, marginTop: space.xl },
  description: { ...typography.body, marginTop: space.md, marginBottom: space.xxl },
  options: { gap: space.md },
  option: { minHeight: 52, borderRadius: radius.small, borderWidth: 1, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  optionText: { ...typography.bodyMedium, flex: 1 },
  check: { ...typography.h3, marginLeft: space.md },
  footer: { flexDirection: 'row', gap: space.md, padding: space.xl },
  footerButton: { flex: 1 },
});

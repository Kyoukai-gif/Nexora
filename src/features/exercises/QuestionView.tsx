import React, { useState } from 'react';
import { useMemo } from 'react';
import { View, Text, StyleSheet, Pressable, TextInput } from 'react-native';
import { Eye } from 'lucide-react-native';
import * as Haptics from '@/utils/haptics';
import { typography, radius, space, useTheme } from '@/theme';
import type { ExerciseType } from '@/domain/types';

export interface QuestionViewProps {
  type: ExerciseType;
  prompt: string;
  payload: Record<string, unknown>;
  onChange: (answer: unknown) => void;
  answer: unknown;
}

export function AnswerInput(props: QuestionViewProps) {
  switch (props.type) {
    case 'mcq_single':
      return <McqSingle {...props} />;
    case 'mcq_multiple':
      return <McqMultiple {...props} />;
    case 'cloze':
      return <Cloze {...props} />;
    case 'matching':
      return <Matching {...props} />;
    case 'chronological_order':
    case 'logical_order':
      return <Ordering {...props} />;
    case 'flashcard':
      return <Flashcard {...props} />;
    case 'true_false_justified':
      return <TrueFalse {...props} />;
    case 'reformulation':
    case 'free_recall':
    case 'oral_explanation':
      return <LongText {...props} />;
    default:
      return <ShortTextOrOpen {...props} />;
  }
}

function strArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

function OptionRow({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { styles } = useQuestionTheme();
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}
      style={[styles.option, active && styles.optionActive]}
    >
      <Text style={[styles.optionText, active && styles.optionTextActive]}>{label}</Text>
    </Pressable>
  );
}

function McqSingle({ payload, onChange, answer }: QuestionViewProps) {
  const { styles } = useQuestionTheme();
  const options = strArray(payload.options);
  return (
    <View style={styles.stack}>
      {options.map((option, i) => (
        <OptionRow key={i} label={option} active={answer === i} onPress={() => onChange(i)} />
      ))}
    </View>
  );
}

function McqMultiple({ payload, onChange, answer }: QuestionViewProps) {
  const { styles } = useQuestionTheme();
  const options = strArray(payload.options);
  const selected = Array.isArray(answer) ? (answer as number[]) : [];
  return (
    <View style={styles.stack}>
      {options.map((option, i) => (
        <OptionRow
          key={i}
          label={option}
          active={selected.includes(i)}
          onPress={() =>
            onChange(selected.includes(i) ? selected.filter((s) => s !== i) : [...selected, i])
          }
        />
      ))}
    </View>
  );
}

function Cloze({ payload, onChange, answer }: QuestionViewProps) {
  const { colors, styles } = useQuestionTheme();
  const textWithBlanks = String(payload.textWithBlanks ?? '');
  const blanks = Array.isArray(payload.blanks) ? payload.blanks.length : 0;
  const given = Array.isArray(answer) ? (answer as string[]) : new Array(blanks).fill('');
  const parts = textWithBlanks.split('___');
  return (
    <View style={styles.stack}>
      {parts.map((part, i) => (
        <View key={i}>
          <Text style={styles.clozeText}>{part}</Text>
          {i < blanks ? (
            <TextInput
              value={given[i] ?? ''}
              onChangeText={(text) => {
                const next = [...given];
                next[i] = text;
                onChange(next);
              }}
              placeholder="…"
              placeholderTextColor={colors.textTertiary}
              style={styles.input}
              accessibilityLabel={`Blanc ${i + 1}`}
            />
          ) : null}
        </View>
      ))}
    </View>
  );
}

function Matching({ payload, onChange, answer }: QuestionViewProps) {
  const { styles } = useQuestionTheme();
  const pairs = Array.isArray(payload.pairs) ? (payload.pairs as Array<{ left: string; right: string }>) : [];
  const rights = pairs.map((p) => p.right);
  const shuffled = React.useMemo(() => [...rights].sort(() => 0.5 - Math.random()), [payload]);
  const given = (answer ?? {}) as Record<string, string>;
  return (
    <View style={styles.stack}>
      {pairs.map((pair) => (
        <View key={pair.left} style={styles.matchRow}>
          <Text style={styles.matchLeft}>{pair.left}</Text>
          <View style={styles.matchOptions}>
            {shuffled.map((right) => (
              <OptionRow
                key={right}
                label={right}
                active={given[pair.left] === right}
                onPress={() => onChange({ ...given, [pair.left]: right })}
              />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

function Ordering({ payload, onChange, answer }: QuestionViewProps) {
  const { styles } = useQuestionTheme();
  const items = Array.isArray(payload.items) ? (payload.items as Array<{ id: string; label: string }>) : [];
  const given = Array.isArray(answer) ? (answer as string[]) : [];
  const remaining = items.filter((item) => !given.includes(item.id));
  return (
    <View style={styles.stack}>
      <Text style={styles.helpText}>Touchez les éléments dans l'ordre souhaité.</Text>
      {given.map((id, index) => {
        const item = items.find((it) => it.id === id);
        return (
          <Pressable
            key={id}
            style={[styles.option, styles.optionFixed]}
            onPress={() => onChange(given.filter((g) => g !== id))}
            accessibilityLabel={`Retirer ${item?.label} de l'ordre`}
          >
            <Text style={styles.optionTextActive}>
              {index + 1}. {item?.label}
            </Text>
          </Pressable>
        );
      })}
      {remaining.map((item) => (
        <Pressable
          key={item.id}
          style={styles.option}
          onPress={() => onChange([...given, item.id])}
          accessibilityLabel={`Ajouter ${item.label}`}
        >
          <Text style={styles.optionText}>{item.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Flashcard({ payload }: QuestionViewProps) {
  const { colors, styles } = useQuestionTheme();
  const [revealed, setRevealed] = useState(false);
  return (
    <View style={styles.stack}>
      <View style={styles.flashcard}>
        <Text style={styles.flashcardFront}>{String(payload.front ?? '')}</Text>
        {revealed ? <Text style={styles.flashcardBack}>{String(payload.back ?? '')}</Text> : null}
      </View>
      <Pressable
        style={styles.revealButton}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          setRevealed(true);
        }}
        accessibilityLabel="Révéler la réponse"
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Eye size={16} color={colors.primary} />
          <Text style={styles.revealText}>{revealed ? 'Révélé' : 'Révéler la réponse'}</Text>
        </View>
      </Pressable>
    </View>
  );
}

function TrueFalse({ payload, onChange, answer }: QuestionViewProps) {
  const { colors, styles } = useQuestionTheme();
  const given = (answer ?? {}) as { isTrue?: boolean; justification?: string };
  return (
    <View style={styles.stack}>
      <Text style={styles.clozeText}>{String(payload.statement ?? '')}</Text>
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <OptionRow label="Vrai" active={given.isTrue === true} onPress={() => onChange({ ...given, isTrue: true })} />
        </View>
        <View style={{ flex: 1 }}>
          <OptionRow label="Faux" active={given.isTrue === false} onPress={() => onChange({ ...given, isTrue: false })} />
        </View>
      </View>
      <TextInput
        value={given.justification ?? ''}
        onChangeText={(text) => onChange({ ...given, justification: text })}
        placeholder="Justifiez votre réponse…"
        placeholderTextColor={colors.textTertiary}
        multiline
        style={[styles.input, styles.textarea]}
        accessibilityLabel="Justification"
      />
    </View>
  );
}

function LongText({ onChange, answer, payload }: QuestionViewProps) {
  const { colors, styles } = useQuestionTheme();
  const modelAnswer = String(payload.modelAnswer ?? '');
  return (
    <View style={styles.stack}>
      <TextInput
        value={String(answer ?? '')}
        onChangeText={onChange}
        placeholder="Rédigez votre réponse…"
        placeholderTextColor={colors.textTertiary}
        multiline
        style={[styles.input, styles.textarea, { height: 140 }]}
        accessibilityLabel="Réponse rédigée"
      />
      {modelAnswer ? <Text style={styles.helpText}>Un corrigé structuré sera proposé après validation.</Text> : null}
    </View>
  );
}

function ShortTextOrOpen({ payload, onChange, answer }: QuestionViewProps) {
  const { colors, styles } = useQuestionTheme();
  const keywords = strArray(payload.keywords);
  return (
    <View style={styles.stack}>
      <TextInput
        value={String(answer ?? '')}
        onChangeText={onChange}
        placeholder="Votre réponse…"
        placeholderTextColor={colors.textTertiary}
        multiline
        style={[styles.input, styles.textarea]}
        accessibilityLabel="Réponse"
      />
      {keywords.length > 0 ? (
        <Text style={styles.helpText}>Éléments attendus : {keywords.length} notion(s) clé(s).</Text>
      ) : null}
    </View>
  );
}

function useQuestionTheme() {
  const { colors } = useTheme();
  const styles = useMemo(() => StyleSheet.create({
  stack: { gap: space.md },
  option: {
    padding: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  optionFixed: { backgroundColor: colors.primarySoft },
  optionText: { ...typography.body, color: colors.textPrimary },
  optionTextActive: { ...typography.body, color: colors.primary, fontWeight: '600' },
  clozeText: { ...typography.body, color: colors.textPrimary, lineHeight: 24 },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    height: 50,
    fontSize: 15,
    color: colors.textPrimary,
  },
  textarea: { height: 90, paddingTop: space.md, textAlignVertical: 'top' },
  matchRow: { gap: space.sm },
  matchLeft: { ...typography.bodyMedium, color: colors.textPrimary, fontWeight: '600' },
  matchOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  flashcard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
    padding: space.xxl,
    minHeight: 160,
    justifyContent: 'center',
    gap: space.lg,
  },
  flashcardFront: { ...typography.h3, color: colors.textPrimary, textAlign: 'center' },
  flashcardBack: { ...typography.body, color: colors.textSecondary, textAlign: 'center' },
  revealButton: { alignItems: 'center', padding: space.md },
  revealText: { ...typography.bodyMedium, color: colors.primary, fontWeight: '600' },
  helpText: { ...typography.caption, color: colors.textTertiary },
  }), [colors]);
  return { colors, styles };
}

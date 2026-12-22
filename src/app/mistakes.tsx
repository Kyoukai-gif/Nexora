import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '@/store/auth-store';
import { useMistakes, queryKeys } from '@/hooks/use-queries';
import { useQueryClient } from '@tanstack/react-query';
import * as mistakesService from '@/services/mistakes';
import { recurringErrorTypes } from '@/domain/errors-taxonomy';
import { toAppError } from '@/core/errors';
import { typography, radius, space, useTheme } from '@/theme';
import { Card, Badge, Button, ScreenHeader, EmptyState, SkeletonList, ErrorBanner } from '@/components/ui';
import type { ErrorType, ErrorResolution } from '@/domain/types';

const TYPE_LABELS: Record<ErrorType, string> = {
  knowledge: 'Connaissance',
  memorization: 'Mémorisation',
  comprehension: 'Compréhension',
  reasoning: 'Raisonnement',
  inattention: 'Inattention',
  methodological: 'Méthode',
};

const RESOLUTION_BADGE: Record<ErrorResolution, { label: string; tone: 'error' | 'warning' | 'primary' | 'success' }> = {
  unresolved: { label: 'À retravailler', tone: 'error' },
  in_progress: { label: 'En cours', tone: 'warning' },
  candidate_resolved: { label: 'À confirmer', tone: 'primary' },
  resolved: { label: 'Corrigée', tone: 'success' },
};

export default function MistakesScreen() {
  const userId = useAuthStore((s) => s.userId);
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { colors: themeColors } = useTheme();
  const styles = useMistakesStyles();
  const { data: errors, isLoading, isError, refetch } = useMistakes(userId);
  const [selectedType, setSelectedType] = useState<ErrorType | null>(null);
  const [validating, setValidating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(
    () => (errors ?? []).filter((e) => !selectedType || e.type === selectedType),
    [errors, selectedType],
  );
  const recurring = useMemo(() => recurringErrorTypes(errors ?? []).slice(0, 3), [errors]);

  const validateSelection = async () => {
    setValidating(true);
    try {
      const ids = filtered
        .filter((e) => e.resolution === 'candidate_resolved')
        .map((e) => e.id);
      if (ids.length > 0) {
        await mistakesService.validateErrorConcept(ids);
        qc.invalidateQueries({ queryKey: queryKeys.mistakes(userId ?? '') });
      }
    } catch (cause) {
      setError(toAppError(cause).userMessage);
    } finally {
      setValidating(false);
    }
  };

  return (
    <View style={[styles.safe, { paddingTop: insets.top, backgroundColor: themeColors.background }]}>
      <ScreenHeader title="Mes erreurs" subtitle="Chaque erreur est retravaillée jusqu'à maîtrise vérifiée" />
      {error ? <View style={styles.body}><ErrorBanner message={error} onDismiss={() => setError(null)} /></View> : null}
      {recurring.length > 0 ? (
        <View style={styles.recurringWrap}>
          <Text style={styles.recurringLabel}>Récurrentes :</Text>
          {recurring.map((r) => (
            <Pressable key={r.type} onPress={() => setSelectedType(selectedType === r.type ? null : r.type)} hitSlop={6}>
              <Badge label={`${TYPE_LABELS[r.type]} ×${r.count}`} tone="error" />
            </Pressable>
          ))}
          {selectedType ? (
            <Pressable onPress={() => setSelectedType(null)} hitSlop={6}>
              <Text style={styles.clearFilter}>Tout afficher</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {isLoading ? (
        <View style={styles.body}><SkeletonList rows={5} /></View>
      ) : isError ? (
        <View style={styles.body}>
          <EmptyState title="Erreurs indisponibles" description="Vérifie ta connexion puis réessaie." actionLabel="Réessayer" onAction={() => void refetch()} />
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.body}>
          <EmptyState
            title="Aucune erreur"
            description="Les erreurs commises dans vos exercices apparaissent ici pour remédiation ciblée."
          />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {filtered.map((e) => {
            const badge = RESOLUTION_BADGE[e.resolution];
            return (
              <Card key={e.id}>
                <View style={styles.rowBetween}>
                  <Badge label={TYPE_LABELS[e.type]} tone="neutral" />
                  <Badge label={badge.label} tone={badge.tone} />
                </View>
                <Text style={styles.explanation}>{e.explanation}</Text>
                {e.validationsSinceLastAttempt > 0 ? (
                  <Text style={styles.validations}>
                    {e.validationsSinceLastAttempt} réussite(s) autonome(s) sur 3 nécessaires pour clore l'erreur.
                  </Text>
                ) : null}
                <Text style={styles.date}>{new Date(e.createdAt).toLocaleDateString('fr-FR')}</Text>
              </Card>
            );
          })}
          {filtered.some((e) => e.resolution === 'candidate_resolved') ? (
            <Button title="Valider les erreurs confirmées" onPress={validateSelection} loading={validating} />
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

function useMistakesStyles() {
  const { colors } = useTheme();
  return useMemo(() => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  body: { padding: space.xl },
  list: { padding: space.xl, gap: space.md, paddingBottom: space.xxxl },
  recurringWrap: {
    flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm,
    paddingHorizontal: space.xl, marginBottom: space.lg,
  },
  recurringLabel: { ...typography.small, color: colors.textSecondary },
  clearFilter: { ...typography.small, color: colors.primary, fontWeight: '600' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.md },
  explanation: { ...typography.small, color: colors.textSecondary },
  validations: { ...typography.caption, color: colors.primary, marginTop: space.sm },
  date: { ...typography.caption, color: colors.textTertiary, marginTop: space.sm },
  }), [colors]);
}

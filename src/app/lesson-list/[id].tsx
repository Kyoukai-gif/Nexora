import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, Modal } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import * as Haptics from '@/utils/haptics';
import { useQueryClient } from '@tanstack/react-query';
import { useLessons, queryKeys } from '@/hooks/use-queries';
import { useAuthStore } from '@/store/auth-store';
import * as lessonsService from '@/services/lessons';
import { toAppError } from '@/core/errors';
import { radius, space, typography, useTheme } from '@/theme';
import { Card, Badge, EmptyState, SkeletonList, Button, TextField, ScreenHeader, ErrorBanner } from '@/components/ui';

export default function LessonListScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { colors } = useTheme();
  const userId = useAuthStore((state) => state.userId);
  const { data: lessons, isLoading, isError, refetch } = useLessons(id);
  const [modalVisible, setModalVisible] = useState(false);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const submit = async () => {
    if (!title.trim() || !userId) return;
    setCreating(true);
    setError(null);
    try {
      await lessonsService.createLesson(id, userId, title.trim(), (lessons ?? []).length);
      await qc.invalidateQueries({ queryKey: queryKeys.lessons(id) });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setTitle('');
      setModalVisible(false);
    } catch (cause) {
      setError(toAppError(cause).userMessage);
    } finally {
      setCreating(false);
    }
  };

  return (
    <View style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScreenHeader title="Leçons" subtitle="Sélectionne une leçon pour importer tes documents" />
      {isLoading ? (
        <View style={styles.body}><SkeletonList rows={4} /></View>
      ) : isError ? (
        <View style={styles.body}>
          <EmptyState title="Leçons indisponibles" description="Vérifie ta connexion puis réessaie." actionLabel="Réessayer" onAction={() => void refetch()} />
        </View>
      ) : (lessons ?? []).length === 0 ? (
        <View style={styles.body}>
          <EmptyState
            title="Aucune leçon"
            description="Ajoute une leçon, puis importe des photos ou PDF de cours."
            actionLabel="Nouvelle leçon"
            onAction={() => setModalVisible(true)}
          />
        </View>
      ) : (
        <FlatList
          data={lessons ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item, index }) => (
            <Card onPress={() => router.push(`/lesson/${item.id}`)} accessibilityLabel={`Ouvrir ${item.title}`}>
              <View style={styles.row}>
                <Text style={[styles.index, { color: colors.textTertiary }]}>{index + 1}</Text>
                <View style={styles.lessonText}>
                  <Text style={[styles.title, { color: colors.textPrimary }]}>{item.title}</Text>
                  <Text style={[styles.sub, { color: colors.textSecondary }]}>
                    {item.aiAnalysisStatus === 'done'
                      ? 'Analyse IA terminée'
                      : item.aiAnalysisStatus === 'processing'
                        ? 'Analyse IA en cours…'
                        : item.aiAnalysisStatus === 'failed'
                          ? 'Analyse en échec — originale conservée'
                          : 'À importer'}
                  </Text>
                </View>
                <Badge
                  label={item.aiAnalysisStatus === 'done' ? 'Prêt' : item.aiAnalysisStatus === 'processing' ? 'IA…' : item.aiAnalysisStatus === 'failed' ? 'Échec' : 'À faire'}
                  tone={item.aiAnalysisStatus === 'done' ? 'success' : item.aiAnalysisStatus === 'processing' ? 'warning' : item.aiAnalysisStatus === 'failed' ? 'error' : 'neutral'}
                />
              </View>
            </Card>
          )}
        />
      )}

      <View style={styles.footer}>
        <Button title="Nouvelle leçon" onPress={() => setModalVisible(true)} icon={<Plus size={18} color={colors.white} />} />
      </View>

      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
          <View style={[styles.modal, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Nouvelle leçon</Text>
            {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}
            <TextField label="Titre" placeholder="L'URSS de Staline" value={title} onChangeText={setTitle} autoFocus />
            <Button title="Créer" onPress={() => void submit()} loading={creating} disabled={!title.trim()} />
            <Button title="Annuler" variant="ghost" onPress={() => setModalVisible(false)} style={{ marginTop: space.sm }} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  body: { padding: space.xl },
  list: { padding: space.xl, gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  index: { ...typography.bodyMedium, width: 20 },
  lessonText: { flex: 1, gap: 2 },
  title: { ...typography.h3 },
  sub: { ...typography.small },
  footer: { paddingHorizontal: space.xl, paddingBottom: space.xxl },
  modalOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xxl },
  modal: { borderRadius: radius.modal, padding: space.xxl, width: '100%' },
  modalTitle: { ...typography.h2, marginBottom: space.xl },
});

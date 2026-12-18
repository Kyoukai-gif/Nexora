import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, Modal } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useQueryClient } from '@tanstack/react-query';
import { useLessons, queryKeys } from '@/hooks/use-queries';
import * as lessonsService from '@/services/lessons';
import { toAppError } from '@/core/errors';
import { colors, typography, radius, space } from '@/theme';
import { Card, Badge, EmptyState, SkeletonList, Button, TextField, ScreenHeader } from '@/components/ui';
import type { Lesson } from '@/types/models';

export default function LessonListScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { data: lessons, isLoading } = useLessons(id);
  const [modalVisible, setModalVisible] = useState(false);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!title.trim()) return;
    try {
      await lessonsService.createLesson(id, (lessons?.[0]?.userId) ?? '', title.trim(), (lessons ?? []).length);
      qc.invalidateQueries({ queryKey: queryKeys.lessons(id) });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setTitle('');
      setModalVisible(false);
    } catch (e) {
      setError(toAppError(e).userMessage);
    }
  };

  return (
    <View style={styles.safe}>
      <ScreenHeader title="Leçons" subtitle="Sélectionnez une leçon pour importer vos documents" />
      {isLoading ? (
        <View style={styles.body}><SkeletonList rows={4} /></View>
      ) : (lessons ?? []).length === 0 ? (
        <View style={styles.body}>
          <EmptyState
            title="Aucune leçon"
            description="Ajoutez une leçon, puis importez des photos ou PDF de cours."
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
            <Card onPress={() => router.push(`/lesson/${item.id}`)}>
              <View style={styles.row}>
                <Text style={styles.index}>{index + 1}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{item.title}</Text>
                  <Text style={styles.sub}>
                    {item.aiAnalysisStatus === 'done'
                      ? 'Analyse IA terminée'
                      : item.aiAnalysisStatus === 'processing'
                        ? 'Analyse IA en cours…'
                        : 'À importer'}
                  </Text>
                </View>
                <Badge
                  label={item.aiAnalysisStatus === 'done' ? 'Prêt' : item.aiAnalysisStatus === 'processing' ? 'IA…' : 'À faire'}
                  tone={item.aiAnalysisStatus === 'done' ? 'success' : item.aiAnalysisStatus === 'processing' ? 'warning' : 'neutral'}
                />
              </View>
            </Card>
          )}
        />
      )}

      <View style={styles.footer}>
        <Button title="Nouvelle leçon" onPress={() => setModalVisible(true)} icon={<Plus size={18} color={colors.white} />} />
      </View>

      <Modal visible={modalVisible} transparent animationType="fade" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Nouvelle leçon</Text>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <TextField label="Titre" placeholder="L'URSS de Staline" value={title} onChangeText={setTitle} autoFocus />
            <Button title="Créer" onPress={submit} disabled={!title.trim()} />
            <Button title="Annuler" variant="ghost" onPress={() => setModalVisible(false)} style={{ marginTop: space.sm }} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  body: { padding: space.xl },
  list: { padding: space.xl, gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  index: { ...typography.bodyMedium, color: colors.textTertiary, width: 20 },
  title: { ...typography.h3, color: colors.textPrimary },
  sub: { ...typography.small, color: colors.textSecondary, marginTop: 2 },
  footer: { paddingHorizontal: space.xl, paddingBottom: space.xxl },
  modalOverlay: { flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', padding: space.xxl },
  modal: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: space.xxl, width: '100%' },
  modalTitle: { ...typography.h2, color: colors.textPrimary, marginBottom: space.xl },
  error: { ...typography.small, color: colors.error, marginBottom: space.md },
});

import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, Modal } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Plus, FilePlus2 } from 'lucide-react-native';
import { useChapters, useSubjectAssessments, useCreateChapter, useSubjects } from '@/hooks/use-queries';
import { useAuthStore } from '@/store/auth-store';
import { toAppError } from '@/core/errors';
import { radius, space, typography, useTheme } from '@/theme';
import { Card, Badge, EmptyState, SkeletonList, Button, TextField, ScreenHeader, ErrorBanner } from '@/components/ui';
import type { Chapter } from '@/types/models';

export default function SubjectScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const userId = useAuthStore((state) => state.userId);
  const { data: chapters, isLoading, isError, refetch } = useChapters(id);
  const { data: subjects } = useSubjects(userId);
  const { data: assessments } = useSubjectAssessments(id);
  const createChapter = useCreateChapter(id, userId ?? '');
  const [modalVisible, setModalVisible] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const subject = (subjects ?? []).find((item) => item.id === id);

  const submit = async () => {
    if (!name.trim() || !userId) return;
    setError(null);
    try {
      await createChapter.mutateAsync({ name: name.trim(), orderIndex: (chapters ?? []).length });
      setName('');
      setModalVisible(false);
    } catch (cause) {
      setError(toAppError(cause).userMessage);
    }
  };

  return (
    <View style={[styles.safe, { paddingTop: insets.top, backgroundColor: colors.background }]}>
      <ScreenHeader
        title={subject?.name ?? 'Matière'}
        subtitle={subject ? `Difficulté professeur ${subject.difficulty}/10 · ${assessments?.length ?? 0} contrôle(s)` : 'Organise tes cours'}
      />
      {isLoading ? (
        <View style={styles.body}><SkeletonList rows={4} /></View>
      ) : isError ? (
        <View style={styles.body}>
          <EmptyState title="Matière indisponible" description="Vérifie ta connexion puis réessaie." actionLabel="Réessayer" onAction={() => void refetch()} />
        </View>
      ) : (chapters ?? []).length === 0 ? (
        <View style={styles.body}>
          <EmptyState
            title="Aucun cours pour le moment."
            description="Ajoute un cours ou un chapitre, puis importe tes leçons et documents."
            actionLabel="+ Ajouter un cours"
            onAction={() => setModalVisible(true)}
          />
        </View>
      ) : (
        <FlatList
          data={chapters ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item, index }) => <ChapterCard chapter={item} index={index} onPress={() => router.push(`/lesson-list/${item.id}`)} />}
        />
      )}

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.lg }]}>
        <View style={styles.footerButtons}>
          <View style={styles.footerButton}>
            <Button title="+ Ajouter un cours" variant="secondary" onPress={() => setModalVisible(true)} icon={<Plus size={18} color={colors.primary} />} />
          </View>
          <View style={styles.footerButton}>
            <Button
              title="Créer un contrôle"
              onPress={() => router.push({ pathname: '/assessment/new', params: { subjectId: id } })}
              icon={<FilePlus2 size={18} color={colors.white} />}
            />
          </View>
        </View>
      </View>

      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
          <View style={[styles.modal, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Nouveau cours / chapitre</Text>
            {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}
            <TextField label="Nom" placeholder="La Guerre froide" value={name} onChangeText={setName} autoFocus />
            <Button title="Ajouter" onPress={() => void submit()} loading={createChapter.isPending} disabled={!name.trim()} />
            <Button title="Annuler" variant="ghost" onPress={() => setModalVisible(false)} style={{ marginTop: space.sm }} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

function ChapterCard({ chapter, index, onPress }: { chapter: Chapter; index: number; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Card onPress={onPress} style={styles.chapterCard} accessibilityLabel={`Ouvrir ${chapter.name}`}>
      <View style={styles.row}>
        <View style={[styles.indexBadge, { backgroundColor: colors.primarySoft }]}>
          <Text style={[styles.indexText, { color: colors.primary }]}>{index + 1}</Text>
        </View>
        <View style={styles.chapterText}>
          <Text style={[styles.chapterName, { color: colors.textPrimary }]}>{chapter.name}</Text>
          <Text style={[styles.chapterMeta, { color: colors.textSecondary }]}>Ouvrir les leçons et les documents</Text>
        </View>
        <Badge label="Ouvrir" tone="primary" />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  body: { padding: space.xl },
  list: { padding: space.xl, gap: space.md },
  chapterCard: {},
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  indexBadge: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  indexText: { ...typography.bodyMedium, fontWeight: '700' },
  chapterText: { flex: 1, gap: 4 },
  chapterName: { ...typography.h3 },
  chapterMeta: { ...typography.caption },
  footer: { paddingHorizontal: space.xl },
  footerButtons: { flexDirection: 'row', gap: space.md },
  footerButton: { flex: 1 },
  modalOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xxl },
  modal: { borderRadius: radius.modal, padding: space.xxl, width: '100%' },
  modalTitle: { ...typography.h2, marginBottom: space.xl },
});

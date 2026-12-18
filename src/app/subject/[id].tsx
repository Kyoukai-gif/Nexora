import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, Modal } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Plus, FilePlus2 } from 'lucide-react-native';
import { useChapters, useLessons, useSubjectAssessments, useCreateChapter, queryKeys, useInvalidate } from '@/hooks/use-queries';
import { useAuthStore } from '@/store/auth-store';
import { colors, typography, radius, space } from '@/theme';
import { Card, Badge, EmptyState, SkeletonList, Button, TextField, ScreenHeader, ProgressBar } from '@/components/ui';
import type { Chapter } from '@/types/models';

export default function SubjectScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const userId = useAuthStore((s) => s.userId);
  const { data: chapters, isLoading } = useChapters(id);
  const { data: assessments } = useSubjectAssessments(id);
  const createChapter = useCreateChapter(id, userId ?? '');
  const invalidate = useInvalidate();
  const [modalVisible, setModalVisible] = useState(false);
  const [name, setName] = useState('');

  const submit = async () => {
    if (!name.trim()) return;
    await createChapter.mutateAsync({ name: name.trim(), orderIndex: (chapters ?? []).length });
    setName('');
    setModalVisible(false);
  };

  return (
    <View style={[styles.safe, { paddingTop: insets.top }]}>
      <ScreenHeader
        title="Chapitres"
        subtitle={assessments && assessments.length > 0 ? `${assessments.length} contrôle(s) lié(s)` : 'Organisez vos leçons'}
        right={
          undefined
        }
      />
      {isLoading ? (
        <View style={styles.body}><SkeletonList rows={4} /></View>
      ) : (chapters ?? []).length === 0 ? (
        <View style={styles.body}>
          <EmptyState
            title="Aucun chapitre"
            description="Créez un chapitre, puis ajoutez vos leçons et importez vos documents de cours."
            actionLabel="Nouveau chapitre"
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
          <View style={{ flex: 1 }}>
            <Button title="Nouveau chapitre" variant="secondary" onPress={() => setModalVisible(true)} icon={<Plus size={18} color={colors.primary} />} />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              title="Créer un contrôle"
              onPress={() => router.push({ pathname: '/assessment/new', params: { subjectId: id } })}
              icon={<FilePlus2 size={18} color={colors.white} />}
            />
          </View>
        </View>
      </View>

      <Modal visible={modalVisible} transparent animationType="fade" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Nouveau chapitre</Text>
            <TextField label="Nom du chapitre" placeholder="La Guerre froide" value={name} onChangeText={setName} autoFocus />
            <Button title="Créer" onPress={submit} loading={createChapter.isPending} disabled={!name.trim()} />
            <Button title="Annuler" variant="ghost" onPress={() => setModalVisible(false)} style={{ marginTop: space.sm }} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

function ChapterCard({ chapter, index, onPress }: { chapter: Chapter; index: number; onPress: () => void }) {
  return (
    <Card onPress={onPress} style={styles.chapterCard}>
      <View style={styles.row}>
        <View style={styles.indexBadge}>
          <Text style={styles.indexText}>{index + 1}</Text>
        </View>
        <Text style={styles.chapterName}>{chapter.name}</Text>
        <Badge label="Ouvrir" tone="primary" />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  body: { padding: space.xl },
  list: { padding: space.xl, gap: space.md },
  chapterCard: {},
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  indexBadge: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center',
  },
  indexText: { ...typography.bodyMedium, color: colors.primary, fontWeight: '700' },
  chapterName: { ...typography.h3, color: colors.textPrimary, flex: 1 },
  footer: { paddingHorizontal: space.xl },
  footerButtons: { flexDirection: 'row', gap: space.md },
  modalOverlay: { flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', padding: space.xxl },
  modal: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: space.xxl, width: '100%' },
  modalTitle: { ...typography.h2, color: colors.textPrimary, marginBottom: space.xl },
});

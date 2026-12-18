import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, Modal } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Plus } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '@/store/auth-store';
import { useSubjects, useCreateSubject } from '@/hooks/use-queries';
import { colors, typography, radius, space, subjectPalette } from '@/theme';
import { Card, Badge, EmptyState, SkeletonList, Button, TextField } from '@/components/ui';
import type { Subject } from '@/types/models';

export default function CoursesScreen() {
  const router = useRouter();
  const userId = useAuthStore((s) => s.userId);
  const { data: subjects, isLoading } = useSubjects(userId);
  const [modalVisible, setModalVisible] = useState(false);
  const [name, setName] = useState('');
  const [colorIndex, setColorIndex] = useState(0);
  const createSubject = useCreateSubject(userId ?? '');

  const submit = async () => {
    if (!name.trim() || !userId) return;
    await createSubject.mutateAsync({ name: name.trim(), color: subjectPalette[colorIndex] ?? colors.primary });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setName('');
    setColorIndex(0);
    setModalVisible(false);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Mes cours</Text>
        <Pressable
          onPress={() => setModalVisible(true)}
          accessibilityLabel="Nouvelle matière"
          style={styles.addButton}
          hitSlop={8}
        >
          <Plus size={20} color={colors.white} />
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.body}>
          <SkeletonList rows={5} />
        </View>
      ) : (subjects ?? []).length === 0 ? (
        <View style={styles.body}>
          <EmptyState
            title="Aucune matière"
            description="Créez votre première matière pour importer vos cours et générer des parcours."
            actionLabel="Nouvelle matière"
            onAction={() => setModalVisible(true)}
          />
        </View>
      ) : (
        <FlatList
          data={subjects ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <SubjectCard
              subject={item}
              onPress={() => router.push(`/subject/${item.id}`)}
            />
          )}
        />
      )}

      <Modal visible={modalVisible} transparent animationType="fade" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Nouvelle matière</Text>
            <TextField label="Nom" placeholder="Histoire" value={name} onChangeText={setName} autoFocus />
            <Text style={styles.colorLabel}>Couleur</Text>
            <View style={styles.palette}>
              {subjectPalette.map((c, i) => (
                <Pressable
                  key={c}
                  onPress={() => setColorIndex(i)}
                  accessibilityLabel={`Couleur ${i + 1}`}
                  style={[styles.swatch, { backgroundColor: c }, colorIndex === i && styles.swatchSelected]}
                />
              ))}
            </View>
            <Button title="Créer" onPress={submit} loading={createSubject.isPending} disabled={!name.trim()} />
            <Button title="Annuler" variant="ghost" onPress={() => setModalVisible(false)} style={{ marginTop: space.sm }} />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function SubjectCard({ subject, onPress }: { subject: Subject; onPress: () => void }) {
  return (
    <Card onPress={onPress} accessibilityLabel={`Ouvrir ${subject.name}`} style={styles.subjectCard}>
      <View style={styles.subjectRow}>
        <View style={[styles.subjectDot, { backgroundColor: subject.color }]} />
        <Text style={styles.subjectName}>{subject.name}</Text>
        <Badge label="Ouvrir" tone="primary" />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingTop: space.xl,
    paddingBottom: space.lg,
  },
  title: { ...typography.h1, color: colors.textPrimary },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: space.xl },
  list: { padding: space.xl, gap: space.md },
  subjectCard: { marginBottom: 0 },
  subjectRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  subjectDot: { width: 12, height: 12, borderRadius: 6 },
  subjectName: { ...typography.h3, color: colors.textPrimary, flex: 1 },
  modalOverlay: { flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', padding: space.xxl },
  modal: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: space.xxl, width: '100%' },
  modalTitle: { ...typography.h2, color: colors.textPrimary, marginBottom: space.xl },
  colorLabel: { ...typography.caption, color: colors.textSecondary, marginBottom: space.sm },
  palette: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginBottom: space.xl },
  swatch: { width: 32, height: 32, borderRadius: 16 },
  swatchSelected: { borderWidth: 3, borderColor: colors.textPrimary },
});

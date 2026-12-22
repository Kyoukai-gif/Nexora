import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, Modal, Platform } from 'react-native';
import { showAlert } from '@/utils/dialog';
import { Swipeable } from 'react-native-gesture-handler';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Plus } from 'lucide-react-native';
import * as Haptics from '@/utils/haptics';
import { useAuthStore } from '@/store/auth-store';
import { useSubjects, useCreateSubject, queryKeys, useInvalidate } from '@/hooks/use-queries';
import * as subjectsService from '@/services/subjects';
import { toAppError } from '@/core/errors';
import { radius, space, subjectPalette, typography, useTheme } from '@/theme';
import { Card, Badge, EmptyState, SkeletonList, Button, TextField, ErrorBanner } from '@/components/ui';
import { NoviaHeader } from '@/components/novia/NoviaHeader';
import type { Subject } from '@/types/models';

const RELATIONSHIPS: Array<{ value: Subject['relationship']; label: string }> = [
  { value: 'loved', label: 'J’aime' },
  { value: 'neutral', label: 'Neutre' },
  { value: 'difficult', label: 'Difficile' },
];

export default function CoursesScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const userId = useAuthStore((state) => state.userId);
  const { data: subjects, isLoading, isError, refetch } = useSubjects(userId);
  const [modalVisible, setModalVisible] = useState(false);
  const [name, setName] = useState('');
  const [colorIndex, setColorIndex] = useState(0);
  const [difficulty, setDifficulty] = useState(5);
  const [relationship, setRelationship] = useState<Subject['relationship']>('neutral');
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string | null>(null);
  const createSubject = useCreateSubject(userId ?? '');
  const invalidate = useInvalidate();
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [editName, setEditName] = useState('');
  const [editVisible, setEditVisible] = useState(false);
  const [actionPending, setActionPending] = useState(false);

  const closeModal = () => {
    if (createSubject.isPending) return;
    setModalVisible(false);
    setError(null);
  };

  const submit = async () => {
    if (!name.trim() || !userId) return;
    setError(null);
    try {
      await createSubject.mutateAsync({
        name: name.trim(),
        color: subjectPalette[colorIndex] ?? colors.primary,
        difficulty,
        relationship,
        comment: comment.trim(),
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setName('');
      setColorIndex(0);
      setDifficulty(5);
      setRelationship('neutral');
      setComment('');
      setModalVisible(false);
    } catch (cause) {
      setError(toAppError(cause).userMessage);
    }
  };

  const openEdit = (subject: Subject) => {
    setEditingSubject(subject);
    setEditName(subject.name);
    setEditVisible(true);
    setError(null);
  };

  const saveEdit = async () => {
    if (!editingSubject || !editName.trim()) return;
    setActionPending(true);
    setError(null);
    try {
      await subjectsService.updateSubject(editingSubject.id, { name: editName.trim() });
      invalidate([[queryKeys.subjects(userId ?? '')]]);
      setEditVisible(false);
      setEditingSubject(null);
    } catch (cause) {
      setError(toAppError(cause).userMessage);
    } finally {
      setActionPending(false);
    }
  };

  const confirmDelete = (subject: Subject) => {
    showAlert('Supprimer la matière', `Supprimer ${subject.name} ? Son contenu sera masqué, avec confirmation.`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          setActionPending(true);
          try {
            await subjectsService.softDeleteSubject(subject.id);
            invalidate([[queryKeys.subjects(userId ?? '')]]);
          } catch (cause) {
            setError(toAppError(cause).userMessage);
          } finally {
            setActionPending(false);
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <NoviaHeader />
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>Mes matières</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Organise tes cours et prépare tes contrôles.</Text>
        </View>
        <Pressable
          onPress={() => setModalVisible(true)}
          accessibilityLabel="Ajouter une matière"
          style={({ pressed }) => [styles.addButton, { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 }]}
          hitSlop={8}
        >
          <Plus size={20} color={colors.white} />
        </Pressable>
      </View>
      {error && !modalVisible && !editVisible ? <View style={styles.body}><ErrorBanner message={error} onDismiss={() => setError(null)} /></View> : null}

      {isLoading ? (
        <View style={styles.body}><SkeletonList rows={5} /></View>
      ) : isError ? (
        <View style={styles.body}>
          <EmptyState
            title="Impossible de charger tes matières"
            description="Vérifie ta connexion et la configuration du service de données."
            actionLabel="Réessayer"
            onAction={() => void refetch()}
          />
        </View>
      ) : (subjects ?? []).length === 0 ? (
        <View style={styles.body}>
          <EmptyState
            title="Aucune matière pour le moment."
            description="Ajoute tes matières pour organiser tes cours et préparer tes contrôles."
            actionLabel="+ Ajouter une matière"
            onAction={() => setModalVisible(true)}
          />
        </View>
      ) : (
        <FlatList
          data={subjects ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const card = <SubjectCard subject={item} onPress={() => router.push(`/subject/${item.id}`)} />;
            if (Platform.OS === 'web') {
              return (
                <View style={styles.webSubjectItem}>
                  {card}
                  <View style={styles.webSubjectActions}>
                    <Button title="Modifier" variant="secondary" onPress={() => openEdit(item)} style={styles.webActionButton} />
                    <Button title="Supprimer" variant="danger" onPress={() => confirmDelete(item)} style={styles.webActionButton} />
                  </View>
                </View>
              );
            }
            return (
              <Swipeable
                renderRightActions={() => (
                  <View style={styles.swipeActions}>
                    <Pressable onPress={() => openEdit(item)} accessibilityLabel={`Modifier ${item.name}`} style={[styles.swipeAction, { backgroundColor: colors.backgroundSecondary }]}>
                      <Text style={[styles.swipeText, { color: colors.primary }]}>Modifier</Text>
                    </Pressable>
                    <Pressable onPress={() => confirmDelete(item)} accessibilityLabel={`Supprimer ${item.name}`} style={[styles.swipeAction, { backgroundColor: colors.backgroundSecondary }]}>
                      <Text style={[styles.swipeText, { color: colors.error }]}>Supprimer</Text>
                    </Pressable>
                  </View>
                )}
              >
                {card}
              </Swipeable>
            );
          }}
        />
      )}

      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={closeModal}>
        <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
          <View style={[styles.modal, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Nouvelle matière</Text>
            {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}
            <TextField label="Nom" placeholder="Histoire" value={name} onChangeText={setName} autoFocus />
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Difficulté habituelle du professeur</Text>
            <DifficultySelector value={difficulty} onChange={setDifficulty} />
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Ton rapport à la matière</Text>
            <View style={styles.chips}>
              {RELATIONSHIPS.map((item) => (
                <ChoiceChip
                  key={item.value}
                  label={item.label}
                  active={relationship === item.value}
                  onPress={() => setRelationship(item.value)}
                />
              ))}
            </View>
            <TextField
              label="Commentaire (facultatif)"
              placeholder="Une remarque utile pour Novia…"
              value={comment}
              onChangeText={setComment}
              multiline
            />
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Couleur de repérage</Text>
            <View style={styles.palette}>
              {subjectPalette.map((color, index) => (
                <Pressable
                  key={color}
                  onPress={() => setColorIndex(index)}
                  accessibilityLabel={`Couleur ${index + 1}`}
                  accessibilityState={{ selected: colorIndex === index }}
                  style={[styles.swatch, { backgroundColor: color }, colorIndex === index && { borderColor: colors.textPrimary, borderWidth: 3 }]}
                />
              ))}
            </View>
            <Button title="Ajouter la matière" onPress={submit} loading={createSubject.isPending} disabled={!name.trim()} />
            <Button title="Annuler" variant="ghost" onPress={closeModal} style={{ marginTop: space.sm }} />
          </View>
        </View>
      </Modal>

      <Modal visible={editVisible} transparent animationType="fade" onRequestClose={() => setEditVisible(false)}>
        <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
          <View style={[styles.modal, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Modifier la matière</Text>
            {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}
            <TextField label="Nom" value={editName} onChangeText={setEditName} autoFocus />
            <Button title="Enregistrer" onPress={() => void saveEdit()} loading={actionPending} disabled={!editName.trim()} />
            <Button title="Annuler" variant="ghost" onPress={() => setEditVisible(false)} style={{ marginTop: space.sm }} />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function DifficultySelector({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.difficultyWrap}>
      <Text style={[styles.difficultyValue, { color: colors.primary }]}>{value}/10</Text>
      <View style={styles.difficultyTrack}>
        {Array.from({ length: 11 }, (_, index) => (
          <Pressable
            key={index}
            onPress={() => onChange(index)}
            accessibilityRole="button"
            accessibilityLabel={`Difficulté ${index} sur 10`}
            accessibilityState={{ selected: value === index }}
            style={[styles.difficultyStep, { backgroundColor: index <= value ? colors.primary : colors.backgroundSecondary }]}
          />
        ))}
      </View>
    </View>
  );
}

function ChoiceChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[styles.chip, { backgroundColor: active ? colors.primarySoft : colors.surface, borderColor: active ? colors.primary : colors.border }]}
    >
      <Text style={[styles.chipText, { color: active ? colors.primaryPressed : colors.textPrimary }]}>{label}</Text>
    </Pressable>
  );
}

function SubjectCard({ subject, onPress }: { subject: Subject; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Card onPress={onPress} accessibilityLabel={`Ouvrir ${subject.name}`} style={styles.subjectCard}>
      <View style={styles.subjectRow}>
        <View style={[styles.subjectDot, { backgroundColor: subject.color }]} />
        <View style={styles.subjectText}>
          <Text style={[styles.subjectName, { color: colors.textPrimary }]}>{subject.name}</Text>
          <Text style={[styles.subjectMeta, { color: colors.textSecondary }]}>
            Difficulté professeur {subject.difficulty}/10 · {subject.relationship === 'loved' ? 'matière appréciée' : subject.relationship === 'difficult' ? 'matière difficile' : 'rapport neutre'}
          </Text>
          {subject.comment ? <Text style={[styles.subjectMeta, { color: colors.textSecondary }]}>{subject.comment}</Text> : null}
        </View>
        <Badge label="Ouvrir" tone="primary" />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.xl, paddingTop: space.xl, paddingBottom: space.lg, gap: space.md },
  headerText: { flex: 1 },
  title: { ...typography.h1 },
  subtitle: { ...typography.small, marginTop: space.xs },
  addButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  body: { padding: space.xl },
  list: { padding: space.xl, paddingTop: 0, gap: space.md },
  subjectCard: { marginBottom: 0 },
  subjectRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  subjectDot: { width: 12, height: 12, borderRadius: 6 },
  subjectText: { flex: 1, gap: 4 },
  subjectName: { ...typography.h3 },
  subjectMeta: { ...typography.caption },
  swipeActions: { flexDirection: 'row', gap: space.sm, marginBottom: space.md },
  swipeAction: { minWidth: 88, alignItems: 'center', justifyContent: 'center', padding: space.md, borderRadius: radius.small },
  swipeText: { ...typography.caption, fontWeight: '600' },
  webSubjectItem: { gap: space.sm },
  webSubjectActions: { flexDirection: 'row', gap: space.sm },
  webActionButton: { flex: 1 },
  modalOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xxl },
  modal: { borderRadius: radius.modal, padding: space.xxl, width: '100%', maxHeight: '92%' },
  modalTitle: { ...typography.h2, marginBottom: space.xl },
  fieldLabel: { ...typography.caption, marginBottom: space.sm, marginTop: space.sm },
  difficultyWrap: { marginBottom: space.lg },
  difficultyValue: { ...typography.bodyMedium, marginBottom: space.sm },
  difficultyTrack: { flexDirection: 'row', gap: 4 },
  difficultyStep: { flex: 1, height: 10, borderRadius: 5 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.lg },
  chip: { paddingHorizontal: space.lg, paddingVertical: space.sm, borderRadius: radius.pill, borderWidth: 1 },
  chipText: { ...typography.small, fontWeight: '600' },
  palette: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginBottom: space.xl },
  swatch: { width: 32, height: 32, borderRadius: 16 },
});

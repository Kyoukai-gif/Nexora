import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, Linking, Modal } from 'react-native';
import { showAlert } from '@/utils/dialog';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FileText, BrainCircuit, Plus, MoreHorizontal } from 'lucide-react-native';
import * as Haptics from '@/utils/haptics';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/store/auth-store';
import { useDocuments, useKnowledge, useLesson, queryKeys } from '@/hooks/use-queries';
import * as lessonsService from '@/services/lessons';
import type { PendingCourseFile } from '@/components/novia/CourseImportSheet';
import { CourseImportSheet } from '@/components/novia/CourseImportSheet';
import { toAppError } from '@/core/errors';
import { radius, space, typography, useTheme } from '@/theme';
import { Card, Badge, EmptyState, SkeletonList, Button, ScreenHeader, ErrorBanner, TextField } from '@/components/ui';

export default function LessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useAuthStore((state) => state.userId);
  const router = useRouter();
  const qc = useQueryClient();
  const { colors } = useTheme();
  const { data: lesson } = useLesson(id);
  const { data: documents, isLoading: loadingDocs } = useDocuments(id);
  const { data: knowledge, isLoading: loadingKnowledge } = useKnowledge(id);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ imported: 0, total: 0 });
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'original' | 'transcript'>('original');
  const [renameVisible, setRenameVisible] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [renaming, setRenaming] = useState(false);

  const importFiles = async (files: PendingCourseFile[]): Promise<string[]> => {
    if (!userId || files.length === 0 || busy) return [];
    const importedUris: string[] = [];
    setBusy(true);
    setError(null);
    setProgress({ imported: 0, total: files.length });
    try {
      for (let index = 0; index < files.length; index += 1) {
        const file = files[index]!;
        await lessonsService.importDocument({
          lessonId: id,
          userId,
          fileUri: file.uri,
          fileName: file.fileName,
          mimeType: file.mimeType,
          kind: file.kind,
          base64: file.base64,
        });
        importedUris.push(file.uri);
        setProgress({ imported: index + 1, total: files.length });
      }
      await Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.documents(id) }),
        qc.invalidateQueries({ queryKey: queryKeys.knowledge(id) }),
        qc.invalidateQueries({ queryKey: queryKeys.lesson(id) }),
      ]);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSheetVisible(false);
      return importedUris;
    } catch (cause) {
      setError(toAppError(cause).userMessage);
      return importedUris;
    } finally {
      setBusy(false);
    }
  };

  const openDocument = async (storagePath: string) => {
    setError(null);
    try {
      const url = await lessonsService.getDocumentUrl(storagePath);
      await Linking.openURL(url);
    } catch (cause) {
      setError(toAppError(cause).userMessage);
    }
  };

  const rename = async () => {
    if (!newTitle.trim()) return;
    setRenaming(true);
    setError(null);
    try {
      await lessonsService.updateLesson(id, { title: newTitle.trim() });
      await qc.invalidateQueries({ queryKey: queryKeys.lesson(id) });
      setRenameVisible(false);
    } catch (cause) {
      setError(toAppError(cause).userMessage);
    } finally {
      setRenaming(false);
    }
  };

  const confirmDelete = () => {
    showAlert('Supprimer ce cours', 'Les documents et la retranscription seront supprimés. Cette action est irréversible.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          try {
            await lessonsService.deleteLesson(id);
            router.back();
          } catch (cause) {
            setError(toAppError(cause).userMessage);
          }
        },
      },
    ]);
  };

  const openMenu = () => {
    showAlert('Options du cours', undefined, [
      { text: 'Renommer', onPress: () => { setNewTitle(lesson?.title ?? ''); setRenameVisible(true); } },
      { text: 'Supprimer', style: 'destructive', onPress: confirmDelete },
      { text: 'Annuler', style: 'cancel' },
    ]);
  };

  const statusLabel = lesson?.aiAnalysisStatus === 'done'
    ? 'Analyse terminée'
    : lesson?.aiAnalysisStatus === 'processing'
      ? 'Analyse en cours'
      : lesson?.aiAnalysisStatus === 'failed'
        ? 'Analyse en échec'
        : 'En attente d’analyse';

  return (
    <View style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title={lesson?.title ?? 'Cours'}
        subtitle={statusLabel}
        right={<Pressable onPress={openMenu} accessibilityLabel="Options du cours" hitSlop={8}><MoreHorizontal size={22} color={colors.textSecondary} /></Pressable>}
      />
      <ScrollView contentContainerStyle={styles.container}>
        {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}
        <Card style={styles.analysisCard}>
          <View style={styles.analysisRow}>
            <BrainCircuit size={22} color={colors.primary} />
            <View style={styles.analysisText}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Analyse de ton cours</Text>
              <Text style={[styles.help, { color: colors.textSecondary }]}>
                {lesson?.aiAnalysisStatus === 'processing'
                  ? 'Le serveur traite les documents. Cette page se mettra à jour avec l’état réel de l’analyse.'
                  : lesson?.aiAnalysisStatus === 'done'
                    ? 'Les notions extraites sont disponibles dans la retranscription Novia.'
                    : lesson?.aiAnalysisStatus === 'failed'
                      ? 'L’analyse a échoué. Les originaux sont conservés ; tu peux réessayer en ajoutant un document.'
                      : 'Ajoute des documents pour lancer l’OCR et la structuration pédagogique.'}
              </Text>
            </View>
            {lesson?.aiAnalysisStatus === 'processing' ? <ActivityIndicator color={colors.primary} /> : <Badge label={statusLabel} tone={lesson?.aiAnalysisStatus === 'done' ? 'success' : lesson?.aiAnalysisStatus === 'failed' ? 'error' : 'neutral'} />}
          </View>
        </Card>

        <View style={styles.viewButtons}>
          <Button title="Voir mon cours" variant={view === 'original' ? 'primary' : 'secondary'} onPress={() => setView('original')} style={styles.viewButton} />
          <Button title="Cours retranscrit" variant={view === 'transcript' ? 'primary' : 'secondary'} onPress={() => setView('transcript')} style={styles.viewButton} />
        </View>
        <Button title="+ Ajouter des photos ou des documents" variant="secondary" onPress={() => { setError(null); setSheetVisible(true); }} icon={<Plus size={18} color={colors.primary} />} />

        {view === 'original' ? (
          <>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Documents originaux</Text>
            {loadingDocs ? <SkeletonList rows={2} /> : (documents ?? []).length === 0 ? (
              <Card><Text style={[styles.help, { color: colors.textSecondary }]}>Les documents originaux apparaîtront ici après import. Touchez un document pour l’ouvrir.</Text></Card>
            ) : (
              (documents ?? []).map((document) => (
                <Pressable key={document.id} onPress={() => void openDocument(document.storagePath)} accessibilityRole="button" accessibilityLabel={`Ouvrir ${document.storagePath.split('/').pop()}`}>
                  <Card style={styles.documentCard}>
                    <View style={styles.docRow}>
                      <FileText size={18} color={colors.primary} />
                      <Text style={[styles.docPath, { color: colors.textPrimary }]} numberOfLines={1}>{document.storagePath.split('/').pop()}</Text>
                      <Badge label={document.kind.toUpperCase()} tone="neutral" />
                    </View>
                  </Card>
                </Pressable>
              ))
            )}
          </>
        ) : (
          <>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Retranscription Novia</Text>
            {loadingKnowledge ? <SkeletonList rows={3} /> : (knowledge ?? []).length === 0 ? (
              <Card><Text style={[styles.help, { color: colors.textSecondary }]}>La retranscription structurée sera disponible après l’analyse des documents.</Text></Card>
            ) : (
              (knowledge ?? []).map((unit) => (
                <Card key={unit.id} style={styles.knowledgeCard}>
                  <View style={styles.unitHeader}>
                    <Text style={[styles.unitLabel, { color: colors.textPrimary }]}>{unit.label}</Text>
                    <Badge label={unit.unitType} tone={unit.isExternalComplement ? 'warning' : 'primary'} />
                  </View>
                  <Text style={[styles.unitContent, { color: colors.textSecondary }]}>{unit.content}</Text>
                  {unit.isExternalComplement ? <Text style={[styles.complement, { color: colors.warning }]}>Complément extérieur au document — à vérifier.</Text> : null}
                </Card>
              ))
            )}
          </>
        )}
      </ScrollView>

      <CourseImportSheet
        visible={sheetVisible}
        busy={busy}
        progress={progress}
        error={error}
        onClose={() => setSheetVisible(false)}
        onSubmit={importFiles}
        onError={setError}
      />

      <Modal visible={renameVisible} transparent animationType="fade" onRequestClose={() => setRenameVisible(false)}>
        <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
          <View style={[styles.modal, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Renommer le cours</Text>
            <TextField label="Nouveau titre" value={newTitle} onChangeText={setNewTitle} autoFocus />
            <Button title="Enregistrer" onPress={() => void rename()} loading={renaming} disabled={!newTitle.trim()} />
            <Button title="Annuler" variant="ghost" onPress={() => setRenameVisible(false)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: space.xl, gap: space.md, paddingBottom: space.xxxl * 2 },
  analysisCard: { borderRadius: radius.card },
  analysisRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  analysisText: { flex: 1, gap: space.xs },
  sectionTitle: { ...typography.h3 },
  help: { ...typography.small },
  viewButtons: { flexDirection: 'row', gap: space.md },
  viewButton: { flex: 1 },
  documentCard: { padding: space.md },
  docRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  docPath: { ...typography.small, flex: 1 },
  knowledgeCard: { gap: space.sm, borderRadius: radius.card },
  unitHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  unitLabel: { ...typography.bodyMedium, fontWeight: '600', flex: 1 },
  unitContent: { ...typography.small },
  complement: { ...typography.caption },
  modalOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xxl },
  modal: { borderRadius: radius.modal, padding: space.xxl, width: '100%' },
  modalTitle: { ...typography.h2, marginBottom: space.xl },
});

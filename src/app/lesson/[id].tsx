import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, Image } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, FileText, BrainCircuit } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Haptics from 'expo-haptics';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/store/auth-store';
import { useDocuments, useKnowledge, queryKeys } from '@/hooks/use-queries';
import * as lessonsService from '@/services/lessons';
import { toAppError } from '@/core/errors';
import { colors, typography, radius, space } from '@/theme';
import { Card, Badge, EmptyState, SkeletonList, Button, ScreenHeader, ErrorBanner } from '@/components/ui';

export default function LessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useAuthStore((s) => s.userId);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { data: documents, isLoading: loadingDocs } = useDocuments(id);
  const { data: knowledge, isLoading: loadingKnowledge } = useKnowledge(id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pickPhoto = async () => {
    setError(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError("Accès à la galerie refusé.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      allowsMultipleSelection: true,
      base64: true,
    });
    if (result.canceled || !userId) return;
    setBusy(true);
    try {
      for (const asset of result.assets) {
        if (!asset.base64) continue;
        const compressed = await ImageManipulator.manipulateAsync(asset.uri, [{ resize: { width: 1600 } }], {
          compress: 0.7,
          format: ImageManipulator.SaveFormat.JPEG,
          base64: true,
        });
        await lessonsService.importDocument({
          lessonId: id,
          userId,
          fileUri: compressed.uri,
          fileName: `photo-${Date.now()}.jpg`,
          mimeType: 'image/jpeg',
          kind: 'photo',
          base64: compressed.base64 ?? asset.base64,
        });
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      qc.invalidateQueries({ queryKey: queryKeys.documents(id) });
      qc.invalidateQueries({ queryKey: queryKeys.knowledge(id) });
    } catch (e) {
      setError(toAppError(e).userMessage);
    } finally {
      setBusy(false);
    }
  };

  const pickPdf = async () => {
    setError(null);
    const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', multiple: true });
    if (result.canceled || !userId) return;
    setBusy(true);
    try {
      const { readAsStringAsync, EncodingType } = await import('expo-file-system/legacy');
      for (const file of result.assets) {
        const base64 = await readAsStringAsync(file.uri, { encoding: EncodingType.Base64 });
        await lessonsService.importDocument({
          lessonId: id,
          userId,
          fileUri: file.uri,
          fileName: file.name,
          mimeType: file.mimeType ?? 'application/pdf',
          kind: 'pdf',
          base64,
        });
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      qc.invalidateQueries({ queryKey: queryKeys.documents(id) });
    } catch (e) {
      setError(toAppError(e).userMessage);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.safe}>
      <ScreenHeader title="Leçon" subtitle="Documents originaux et analyse IA" />
      <ScrollView contentContainerStyle={styles.container}>
        {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}

        <View style={styles.importRow}>
          <View style={{ flex: 1 }}>
            <Button title="Photos de cours" variant="secondary" onPress={pickPhoto} icon={<Camera size={18} color={colors.primary} />} loading={busy} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="PDF / documents" variant="secondary" onPress={pickPdf} icon={<FileText size={18} color={colors.primary} />} loading={busy} />
          </View>
        </View>

        <Text style={styles.sectionTitle}>Documents originaux</Text>
        {loadingDocs ? (
          <SkeletonList rows={2} />
        ) : (documents ?? []).length === 0 ? (
          <Card>
            <Text style={styles.emptyText}>
              Importez une photo ou un PDF : le texte sera extrait (OCR) puis structuré en notions par l'IA. L'original
              est conservé pour comparaison.
            </Text>
          </Card>
        ) : (
          (documents ?? []).map((doc) => (
            <Card key={doc.id}>
              <View style={styles.docRow}>
                <FileText size={18} color={colors.textSecondary} />
                <Text style={styles.docPath} numberOfLines={1}>{doc.storagePath.split('/').pop()}</Text>
                <Badge label={doc.kind.toUpperCase()} tone="neutral" />
              </View>
            </Card>
          ))
        )}

        <Text style={styles.sectionTitle}>Notions extraites</Text>
        {loadingKnowledge ? (
          <SkeletonList rows={3} />
        ) : (knowledge ?? []).length === 0 ? (
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <BrainCircuit size={20} color={colors.accent} />
              <Text style={styles.emptyText}>
                Les notions apparaîtront ici après analyse du document. Vous pourrez les corriger si la reconnaissance est incertaine.
              </Text>
            </View>
          </Card>
        ) : (
          (knowledge ?? []).map((unit) => (
            <Card key={unit.id}>
              <View style={styles.unitHeader}>
                <Text style={styles.unitLabel}>{unit.label}</Text>
                <Badge label={unit.unitType} tone={unit.isExternalComplement ? 'accent' : 'primary'} />
              </View>
              <Text style={styles.unitContent}>{unit.content}</Text>
              {unit.isExternalComplement ? (
                <Text style={styles.complement}>Complément extérieur au document — à vérifier.</Text>
              ) : null}
            </Card>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: space.xl, gap: space.md, paddingBottom: space.xxxl * 2 },
  importRow: { flexDirection: 'row', gap: space.md },
  sectionTitle: { ...typography.h3, color: colors.textPrimary, marginTop: space.lg },
  emptyText: { ...typography.small, color: colors.textSecondary, flex: 1 },
  docRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  docPath: { ...typography.small, color: colors.textPrimary, flex: 1 },
  unitHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  unitLabel: { ...typography.bodyMedium, color: colors.textPrimary, fontWeight: '600', flex: 1 },
  unitContent: { ...typography.small, color: colors.textSecondary, marginTop: space.sm },
  complement: { ...typography.caption, color: colors.accent, marginTop: space.sm },
});

import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Modal, Pressable, ScrollView, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { Camera, FileText, Images, X } from 'lucide-react-native';
import { toAppError } from '@/core/errors';
import { readFileAsBase64 } from '@/utils/files';
import { radius, space, typography, useTheme, useReduceMotion } from '@/theme';
import { Button, ErrorBanner, ProgressBar } from '@/components/ui';

export interface PendingCourseFile {
  uri: string;
  fileName: string;
  mimeType: string;
  kind: 'photo' | 'pdf' | 'other';
  base64: string;
}

interface CourseImportSheetProps {
  visible: boolean;
  busy: boolean;
  progress: { imported: number; total: number };
  error: string | null;
  onClose: () => void;
  onSubmit: (files: PendingCourseFile[]) => Promise<string[]>;
  onError: (message: string) => void;
}

export function CourseImportSheet({ visible, busy, progress, error, onClose, onSubmit, onError }: CourseImportSheetProps) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const [files, setFiles] = useState<PendingCourseFile[]>([]);
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    if (!visible) {
      setFiles([]);
      setPicking(false);
    }
  }, [visible]);

  const addFiles = async (assets: Array<{ uri: string; name?: string; mimeType?: string }>, kind: PendingCourseFile['kind']) => {
    setPicking(true);
    onError('');
    try {
      const converted = await Promise.all(assets.map(async (asset) => {
        const mimeType = asset.mimeType ?? (kind === 'photo' ? 'image/jpeg' : kind === 'pdf' ? 'application/pdf' : 'application/octet-stream');
        const resolvedKind: PendingCourseFile['kind'] = mimeType.startsWith('image/')
          ? 'photo'
          : mimeType === 'application/pdf'
            ? 'pdf'
            : 'other';
        const base64 = await readFileAsBase64(asset.uri);
        return {
          uri: asset.uri,
          fileName: asset.name ?? `cours-${Date.now()}.${resolvedKind === 'photo' ? 'jpg' : resolvedKind === 'pdf' ? 'pdf' : 'bin'}`,
          mimeType,
          kind: resolvedKind,
          base64,
        };
      }));
      setFiles((previous) => [...previous, ...converted]);
    } catch (cause) {
      onError(toAppError(cause).userMessage);
    } finally {
      setPicking(false);
    }
  };

  const pickImagesWithDocumentPicker = async () => {
    const result = await DocumentPicker.getDocumentAsync({ type: 'image/*', multiple: true, copyToCacheDirectory: true });
    if (!result.canceled) {
      await addFiles(result.assets.map((asset) => ({ uri: asset.uri, name: asset.name, mimeType: asset.mimeType })), 'photo');
    }
  };

  const pickCamera = async () => {
    if (Platform.OS === 'web') {
      await pickImagesWithDocumentPicker();
      return;
    }
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      onError('Accès à l’appareil photo refusé.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    if (!result.canceled) await addFiles(result.assets, 'photo');
  };

  const pickGallery = async () => {
    if (Platform.OS === 'web') {
      await pickImagesWithDocumentPicker();
      return;
    }
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      onError('Accès à la galerie refusé.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.7 });
    if (!result.canceled) await addFiles(result.assets, 'photo');
  };

  const pickDocuments = async () => {
    const result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*', 'text/plain'], multiple: true, copyToCacheDirectory: true });
    if (result.canceled) return;
    await addFiles(result.assets.map((asset) => ({ uri: asset.uri, name: asset.name, mimeType: asset.mimeType })), 'pdf');
  };

  const submitFiles = async () => {
    try {
      const importedUris = await onSubmit(files);
      if (importedUris.length > 0) {
        setFiles((previous) => previous.filter((file) => !importedUris.includes(file.uri)));
      }
    } catch (cause) {
      onError(toAppError(cause).userMessage);
    }
  };

  return (
    <Modal visible={visible} transparent animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={() => !busy && onClose()}>
      <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>Ajouter un cours</Text>
            <Pressable onPress={onClose} disabled={busy} accessibilityLabel="Fermer l’import" hitSlop={8}><X size={22} color={colors.textSecondary} /></Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.content}>
            {error ? <ErrorBanner message={error} onDismiss={() => onError('')} /> : null}
            <View style={styles.pickerRow}>
              <PickerButton icon={<Camera size={20} color={colors.primary} />} label={Platform.OS === 'web' ? 'Importer une photo' : 'Photographier'} disabled={busy || picking} onPress={() => void pickCamera()} />
              <PickerButton icon={<Images size={20} color={colors.primary} />} label="Galerie" disabled={busy || picking} onPress={() => void pickGallery()} />
              <PickerButton icon={<FileText size={20} color={colors.primary} />} label="PDF / fichiers" disabled={busy || picking} onPress={() => void pickDocuments()} />
            </View>
            {picking ? <Text style={[styles.helper, { color: colors.textSecondary }]}>Lecture des fichiers…</Text> : null}
            {files.length > 0 ? (
              <View style={styles.selectedList}>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Fichiers sélectionnés ({files.length})</Text>
                {files.map((file, index) => (
                  <View key={`${file.uri}-${index}`} style={[styles.fileRow, { borderColor: colors.border }]}>
                    <FileText size={18} color={colors.textSecondary} />
                    <Text style={[styles.fileName, { color: colors.textPrimary }]} numberOfLines={1}>{file.fileName}</Text>
                    <Pressable onPress={() => setFiles((previous) => previous.filter((_, itemIndex) => itemIndex !== index))} disabled={busy} accessibilityLabel={`Retirer ${file.fileName}`} hitSlop={8}>
                      <X size={18} color={colors.error} />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={[styles.helper, { color: colors.textSecondary }]}>Sélectionne plusieurs photos ou documents. Tu pourras les retirer avant l’envoi.</Text>
            )}
            {busy ? (
              <View style={styles.progressWrap}>
                <ProgressBar progress={progress.total === 0 ? 0 : progress.imported / progress.total} />
                <Text style={[styles.helper, { color: colors.textSecondary }]}>Envoi sécurisé : {progress.imported} / {progress.total} fichier(s)</Text>
              </View>
            ) : null}
          </ScrollView>
          <View style={styles.footer}>
            <Button title="Analyser mon cours" onPress={() => void submitFiles()} loading={busy} disabled={files.length === 0 || busy || picking} />
            <Button title="Annuler" variant="ghost" onPress={onClose} disabled={busy} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function PickerButton({ icon, label, disabled, onPress }: { icon: React.ReactNode; label: string; disabled: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" style={[styles.pickerButton, { backgroundColor: colors.primarySoft, borderColor: colors.borderStrong, opacity: disabled ? 0.5 : 1 }]}>
      {icon}
      <Text style={[styles.pickerLabel, { color: colors.primary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: radius.modal, borderTopRightRadius: radius.modal, paddingHorizontal: space.xl, paddingTop: space.md, maxHeight: '92%' },
  handle: { alignSelf: 'center', width: 42, height: 4, borderRadius: 2, backgroundColor: '#A0A8B8', marginBottom: space.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { ...typography.h2 },
  content: { paddingVertical: space.lg, gap: space.lg },
  pickerRow: { flexDirection: 'row', gap: space.sm },
  pickerButton: { flex: 1, minHeight: 76, borderRadius: radius.small, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm, padding: space.sm },
  pickerLabel: { ...typography.micro, textAlign: 'center' },
  helper: { ...typography.small },
  selectedList: { gap: space.sm },
  sectionTitle: { ...typography.h3 },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1, borderRadius: radius.small, padding: space.md },
  fileName: { ...typography.small, flex: 1 },
  progressWrap: { gap: space.sm },
  footer: { gap: space.sm, paddingBottom: space.xl },
});

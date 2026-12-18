import { getSupabase } from './supabase';
import { AppError } from '@/core';

export type Bucket = 'lesson-documents' | 'avatars';

export async function uploadFile(
  bucket: Bucket,
  path: string,
  body: ArrayBuffer | Uint8Array,
  contentType: string,
): Promise<string> {
  const supabase = getSupabase();
  const { error } = await supabase.storage.from(bucket).upload(path, body, {
    contentType,
    upsert: true,
  });
  if (error) {
    throw new AppError('storage', "Échec de l'envoi du fichier.", error.message, error);
  }
  return path;
}

export async function getSignedUrl(bucket: Bucket, path: string, expiresIn = 3600): Promise<string> {
  const supabase = getSupabase();
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, expiresIn);
  if (error || !data) {
    throw new AppError('storage', 'Fichier indisponible.', error?.message, error);
  }
  return data.signedUrl;
}

export async function removeFile(bucket: Bucket, paths: string[]): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.storage.from(bucket).remove(paths);
  if (error) {
    throw new AppError('storage', 'Suppression impossible.', error.message, error);
  }
}

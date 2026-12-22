import { Platform } from 'react-native';

export async function readFileAsBase64(uri: string): Promise<string> {
  if (Platform.OS !== 'web') {
    const { readAsStringAsync, EncodingType } = await import('expo-file-system/legacy');
    return readAsStringAsync(uri, { encoding: EncodingType.Base64 });
  }
  const response = await fetch(uri);
  if (!response.ok) throw new Error(`Impossible de lire le fichier (${response.status}).`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

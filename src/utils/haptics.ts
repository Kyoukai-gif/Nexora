import { Platform } from 'react-native';
import * as NativeHaptics from 'expo-haptics';

export const ImpactFeedbackStyle = NativeHaptics.ImpactFeedbackStyle;
export const NotificationFeedbackType = NativeHaptics.NotificationFeedbackType;

const isWeb = Platform.OS === 'web';

export async function selectionAsync(): Promise<void> {
  if (isWeb) return;
  await NativeHaptics.selectionAsync().catch(() => undefined);
}

export async function impactAsync(style: NativeHaptics.ImpactFeedbackStyle): Promise<void> {
  if (isWeb) return;
  await NativeHaptics.impactAsync(style).catch(() => undefined);
}

export async function notificationAsync(type: NativeHaptics.NotificationFeedbackType): Promise<void> {
  if (isWeb) return;
  await NativeHaptics.notificationAsync(type).catch(() => undefined);
}

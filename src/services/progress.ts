import AsyncStorage from '@react-native-async-storage/async-storage';
import type { UUID } from '@/types/models';

export interface ActivityProgress {
  activityId: UUID;
  index: number;
  answers: Record<string, unknown>;
  updatedAt: string;
}

const keyFor = (activityId: UUID) => `novia:activity-progress:${activityId}`;

export async function saveActivityProgress(progress: Omit<ActivityProgress, 'updatedAt'>): Promise<void> {
  const value: ActivityProgress = { ...progress, updatedAt: new Date().toISOString() };
  await AsyncStorage.setItem(keyFor(progress.activityId), JSON.stringify(value));
}

export async function loadActivityProgress(activityId: UUID): Promise<ActivityProgress | null> {
  const value = await AsyncStorage.getItem(keyFor(activityId));
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Partial<ActivityProgress>;
    if (parsed.activityId !== activityId) return null;
    return {
      activityId,
      index: Math.max(0, parsed.index ?? 0),
      answers: parsed.answers ?? {},
      updatedAt: parsed.updatedAt ?? new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function clearActivityProgress(activityId: UUID): Promise<void> {
  await AsyncStorage.removeItem(keyFor(activityId));
}

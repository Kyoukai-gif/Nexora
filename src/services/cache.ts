import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = 'novia:content-cache:';

export async function clearContentCache(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  const contentKeys = keys.filter((key) => key.startsWith(PREFIX));
  if (contentKeys.length > 0) await AsyncStorage.multiRemove(contentKeys);
}

export async function cachedQuery<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const storageKey = `${PREFIX}${key}`;
  try {
    const data = await fetcher();
    await AsyncStorage.setItem(storageKey, JSON.stringify({ savedAt: new Date().toISOString(), data }));
    return data;
  } catch (error) {
    const cached = await AsyncStorage.getItem(storageKey);
    if (cached) {
      try {
        return (JSON.parse(cached) as { data: T }).data;
      } catch {
        return Promise.reject(error);
      }
    }
    throw error;
  }
}

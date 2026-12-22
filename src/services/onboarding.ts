import AsyncStorage from '@react-native-async-storage/async-storage';
import { getSupabase } from '@/infrastructure/supabase';
import { toAppError } from '@/core/errors';
import type { UUID } from '@/types/models';

export interface OnboardingAnswers {
  firstName: string;
  className: string;
  objectives: string[];
  favoriteSubjects: string;
  difficultSubjects: string;
  dailyMinutes: number;
  preferredMoment: string;
  learningPreferences: string[];
  currentAverage: string;
  targetAverage: string;
  organization: string;
  motivation: string;
}

export const EMPTY_ONBOARDING_ANSWERS: OnboardingAnswers = {
  firstName: '',
  className: '',
  objectives: [],
  favoriteSubjects: '',
  difficultSubjects: '',
  dailyMinutes: 45,
  preferredMoment: '',
  learningPreferences: [],
  currentAverage: '',
  targetAverage: '',
  organization: '',
  motivation: '',
};

const STORAGE_KEY = 'novia:onboarding-answers:v1';

export async function saveOnboardingAnswers(answers: OnboardingAnswers): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(answers));
}

export async function loadOnboardingAnswers(): Promise<OnboardingAnswers | null> {
  const value = await AsyncStorage.getItem(STORAGE_KEY);
  if (!value) return null;
  try {
    return { ...EMPTY_ONBOARDING_ANSWERS, ...(JSON.parse(value) as Partial<OnboardingAnswers>) };
  } catch {
    return null;
  }
}

export async function clearOnboardingAnswers(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY);
}

export async function applyPendingOnboarding(userId: UUID): Promise<void> {
  const answers = await loadOnboardingAnswers();
  if (!answers) return;
  const supabase = getSupabase();
  const { error } = await supabase
    .from('profiles')
    .update({
      display_name: answers.firstName.trim(),
      school_level: answers.className || null,
      onboarding_answers: answers as never,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId);
  if (error) throw toAppError(error);
  await clearOnboardingAnswers();
}

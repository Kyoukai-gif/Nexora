import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Award, Flame, Medal } from 'lucide-react-native';
import { useAuthStore } from '@/store/auth-store';
import { useAchievements, useProfile } from '@/hooks/use-queries';
import { rankFromXp } from '@/domain/gamification';
import { space, typography, useTheme } from '@/theme';

export function NoviaHeader() {
  const router = useRouter();
  const { colors } = useTheme();
  const userId = useAuthStore((state) => state.userId);
  const { data: profile, isLoading: profileLoading } = useProfile(userId);
  const { data: achievements, isLoading: achievementsLoading } = useAchievements(userId);
  const rank = profile ? rankFromXp(profile.totalXp) : null;

  const open = (section: 'streak' | 'rank' | 'badges') =>
    router.push({ pathname: '/progress', params: { section } });

  return (
    <View style={[styles.wrap, { backgroundColor: colors.surface, borderBottomColor: colors.separator }]}>
      <HeaderAction
        label={profileLoading ? 'Série' : profile ? `Série ${profile.streakDays} j` : 'Série —'}
        accessibilityLabel="Ouvrir la série quotidienne"
        onPress={() => open('streak')}
        icon={<Flame size={17} color={colors.warning} />}
        color={colors.textSecondary}
      />
      <HeaderAction
        label={profileLoading ? 'Rang' : rank?.name ?? 'Rang —'}
        accessibilityLabel="Ouvrir le détail du rang"
        onPress={() => open('rank')}
        icon={<Award size={17} color={colors.primary} />}
        color={colors.textSecondary}
      />
      <HeaderAction
        label={achievementsLoading ? 'Badges' : achievements ? `${achievements.length} badges` : 'Badges —'}
        accessibilityLabel="Ouvrir la collection de badges"
        onPress={() => open('badges')}
        icon={<Medal size={17} color={colors.success} />}
        color={colors.textSecondary}
      />
    </View>
  );
}

function HeaderAction({
  label,
  accessibilityLabel,
  onPress,
  icon,
  color,
}: {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
      style={({ pressed }) => [styles.action, { opacity: pressed ? 0.65 : 1 }]}
    >
      {icon}
      <Text style={[styles.label, { color }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderBottomWidth: 1,
    paddingHorizontal: space.sm,
    paddingVertical: space.sm,
  },
  action: { flexDirection: 'row', alignItems: 'center', gap: space.xs, flex: 1, justifyContent: 'center' },
  label: { ...typography.micro },
});

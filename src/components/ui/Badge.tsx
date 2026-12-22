import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { typography, radius, space, useTheme } from '@/theme';

type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'error' | 'accent';

export function Badge({ label, tone = 'neutral', style }: { label: string; tone?: Tone; style?: ViewStyle }) {
  const { colors } = useTheme();
  const palette: Record<Tone, { bg: string; fg: string }> = {
    neutral: { bg: colors.backgroundSecondary, fg: colors.textSecondary },
    primary: { bg: colors.primarySoft, fg: colors.primary },
    success: { bg: colors.successSoft, fg: colors.success },
    warning: { bg: colors.warningSoft, fg: colors.warning },
    error: { bg: colors.errorSoft, fg: colors.error },
    accent: { bg: colors.accentSoft, fg: colors.accent },
  };
  const selected = palette[tone];
  return (
    <View style={[styles.badge, { backgroundColor: selected.bg }, style]} accessibilityLabel={label}>
      <Text style={[styles.text, { color: selected.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  text: { ...typography.caption, fontWeight: '600' },
});

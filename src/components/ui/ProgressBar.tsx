import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '@/theme';

export function ProgressBar({ progress, color, height = 8 }: { progress: number; color?: string; height?: number }) {
  const { colors } = useTheme();
  const clamped = Math.min(1, Math.max(0, progress));
  return (
    <View
      style={[styles.track, { height, borderRadius: height / 2, backgroundColor: colors.backgroundSecondary }]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
    >
      <View
        style={{
          width: `${clamped * 100}%`,
          backgroundColor: color ?? colors.primary,
          borderRadius: height / 2,
          height,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { overflow: 'hidden', width: '100%' },
});

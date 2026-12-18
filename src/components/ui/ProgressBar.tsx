import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors, radius } from '@/theme';

export function ProgressBar({ progress, color = colors.primary, height = 8 }: { progress: number; color?: string; height?: number }) {
  const clamped = Math.min(1, Math.max(0, progress));
  return (
    <View style={[styles.track, { height, borderRadius: height / 2 }]} accessibilityRole="progressbar">
      <View
        style={{
          width: `${clamped * 100}%`,
          backgroundColor: color,
          borderRadius: height / 2,
          height,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { backgroundColor: colors.surfaceSecondary, overflow: 'hidden', width: '100%' },
});

import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Reanimated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing } from 'react-native-reanimated';
import { radius, space, useTheme, useReduceMotion } from '@/theme';

export function Skeleton({ width = '100%', height = 20, style }: { width?: number | string; height?: number; style?: object }) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const opacity = useSharedValue(0.4);
  useEffect(() => {
    if (reduceMotion) {
      opacity.value = 1;
      return;
    }
    opacity.value = withRepeat(
      withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
  }, [opacity, reduceMotion]);
  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Reanimated.View
      style={[
        { width: width as number, height, backgroundColor: colors.backgroundSecondary, borderRadius: radius.sm },
        animated,
        style,
      ]}
    />
  );
}

export function SkeletonList({ rows = 4 }: { rows?: number }) {
  return (
    <View style={{ gap: space.md }}>
      {Array.from({ length: rows }).map((_, index) => (
        <View key={index} style={styles.row}>
          <Skeleton width={40} height={40} style={{ borderRadius: radius.md }} />
          <View style={{ flex: 1, gap: space.sm }}>
            <Skeleton height={16} />
            <Skeleton height={12} width="60%" />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.lg, alignItems: 'center' },
});

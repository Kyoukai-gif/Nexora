import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { typography, space, useTheme } from '@/theme';
import { Button } from './Button';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}

export function EmptyState({ title, description, actionLabel, onAction, icon }: EmptyStateProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap} accessibilityLiveRegion="polite">
      {icon ? <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>{icon}</View> : null}
      <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
      <Text style={[styles.description, { color: colors.textSecondary }]}>{description}</Text>
      {actionLabel && onAction ? <Button title={actionLabel} onPress={onAction} style={{ marginTop: space.xl }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: space.xxxl * 2, paddingHorizontal: space.xxl },
  icon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.xl,
  },
  title: { ...typography.h2, textAlign: 'center' },
  description: { ...typography.body, textAlign: 'center', marginTop: space.md },
});

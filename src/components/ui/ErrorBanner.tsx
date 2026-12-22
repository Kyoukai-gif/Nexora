import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { AlertCircle, X } from 'lucide-react-native';
import { typography, radius, space, useTheme } from '@/theme';

export function ErrorBanner({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.wrap, { backgroundColor: colors.errorSoft }]} accessibilityLiveRegion="assertive">
      <AlertCircle size={18} color={colors.error} />
      <Text style={[styles.text, { color: colors.error }]}>{message}</Text>
      {onDismiss ? (
        <Pressable onPress={onDismiss} hitSlop={8} accessibilityLabel="Fermer">
          <X size={16} color={colors.error} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderRadius: radius.small,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    marginBottom: space.lg,
  },
  text: { ...typography.small, flex: 1 },
});

import React, { useState } from 'react';
import { TextInput, StyleSheet, Text, View, TextInputProps } from 'react-native';
import { typography, radius, space, useTheme } from '@/theme';

interface TextFieldProps extends TextInputProps {
  label?: string;
  error?: string;
  valid?: boolean;
  multiline?: boolean;
}

export const TextField = React.forwardRef<TextInput, TextFieldProps>(
  ({ label, error, valid, multiline, style, onFocus, onBlur, ...props }, ref) => {
    const { colors } = useTheme();
    const [focused, setFocused] = useState(false);
    return (
      <View style={styles.wrap}>
        {label ? <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text> : null}
        <TextInput
          ref={ref}
          placeholderTextColor={colors.textTertiary}
          multiline={multiline}
          accessibilityLabel={label}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.input,
            {
              backgroundColor: colors.surface,
              borderColor: error ? colors.error : valid ? colors.success : focused ? colors.primary : colors.border,
              color: colors.textPrimary,
            },
            multiline && styles.multiline,
            style,
          ]}
          {...props}
        />
        {error ? <Text style={[styles.error, { color: colors.error }]}>{error}</Text> : null}
      </View>
    );
  },
);
TextField.displayName = 'TextField';

const styles = StyleSheet.create({
  wrap: { marginBottom: space.lg },
  label: { ...typography.caption, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: radius.small,
    paddingHorizontal: space.lg,
    minHeight: 50,
    fontSize: 15,
  },
  multiline: { minHeight: 100, paddingTop: space.md, textAlignVertical: 'top' },
  error: { ...typography.caption, marginTop: 4 },
});

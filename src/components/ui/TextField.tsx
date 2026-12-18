import React from 'react';
import { TextInput, StyleSheet, Text, View, TextInputProps } from 'react-native';
import { colors, typography, radius, space } from '@/theme';

interface TextFieldProps extends TextInputProps {
  label?: string;
  error?: string;
  multiline?: boolean;
}

export const TextField = React.forwardRef<TextInput, TextFieldProps>(
  ({ label, error, multiline, style, ...props }, ref) => {
    return (
      <View style={styles.wrap}>
        {label ? <Text style={styles.label}>{label}</Text> : null}
        <TextInput
          ref={ref}
          placeholderTextColor={colors.textTertiary}
          multiline={multiline}
          accessibilityLabel={label}
          style={[
            styles.input,
            multiline && styles.multiline,
            error ? styles.inputError : null,
            style,
          ]}
          {...props}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>
    );
  },
);
TextField.displayName = 'TextField';

const styles = StyleSheet.create({
  wrap: { marginBottom: space.lg },
  label: { ...typography.caption, color: colors.textSecondary, marginBottom: 6 },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    height: 50,
    fontSize: 15,
    color: colors.textPrimary,
  },
  multiline: { height: 100, paddingTop: space.md, textAlignVertical: 'top' },
  inputError: { borderColor: colors.error },
  error: { ...typography.caption, color: colors.error, marginTop: 4 },
});

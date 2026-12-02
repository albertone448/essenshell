import { useState } from 'react';
import {
  Platform,
  StyleSheet,
  TextInput,
  type TextInputProps,
  View,
  type ViewStyle,
} from 'react-native';

import { getTextStyle, tokens, useTheme } from '@/core/theme';
import { AppText } from '@/shared/ui/AppText';

export interface TextFieldProps extends TextInputProps {
  label: string;
  hideLabel?: boolean;
  helperText?: string;
  errorText?: string;
  disabled?: boolean;
  containerStyle?: ViewStyle;
}

/** Accessible labeled text input with focus ring, error state, and 48dp minimum height. */
export function TextField({
  label,
  hideLabel = false,
  helperText,
  errorText,
  disabled = false,
  containerStyle,
  style,
  accessibilityLabel,
  accessibilityHint,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const { colors } = useTheme();
  const [isFocused, setIsFocused] = useState(false);

  const hasError = Boolean(errorText);
  const borderColor = hasError
    ? colors.error
    : isFocused
      ? colors['focus-ring']
      : disabled
        ? colors['border-subtle']
        : colors['border-strong'];

  const focusOutlineStyle: ViewStyle = isFocused
    ? {
        outlineColor: hasError ? colors.error : colors['focus-ring'],
        outlineWidth: tokens.border.focus,
        outlineOffset: tokens.border.focus,
        outlineStyle: 'solid',
      }
    : {};

  return (
    <View style={[styles.wrapper, containerStyle]}>
      {!hideLabel ? (
        <AppText variant="label" tone={disabled ? 'tertiary' : 'primary'}>
          {label}
        </AppText>
      ) : null}

      <View
        style={[
          styles.inputContainer,
          {
            backgroundColor: disabled ? colors['surface-sunken'] : colors['surface-raised'],
            borderColor,
            borderWidth: isFocused ? tokens.border.focus : tokens.border.hairline,
          },
          focusOutlineStyle,
        ]}
      >
        <TextInput
          editable={!disabled}
          accessibilityLabel={accessibilityLabel ?? label}
          accessibilityHint={accessibilityHint ?? errorText ?? helperText}
          accessibilityState={{ disabled }}
          placeholderTextColor={colors['text-tertiary']}
          selectionColor={colors.brand}
          onFocus={(event) => {
            setIsFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setIsFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.input,
            getTextStyle('body'),
            { color: disabled ? colors['text-tertiary'] : colors['text-primary'] },
            Platform.OS === 'web' ? { outlineWidth: tokens.space['0'] } : undefined,
            style,
          ]}
          {...rest}
        />
      </View>

      {errorText ? (
        <AppText variant="body-sm" tone="error" accessibilityLiveRegion="polite">
          {errorText}
        </AppText>
      ) : helperText ? (
        <AppText variant="body-sm" tone="secondary">
          {helperText}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: tokens.space['1'],
  },
  inputContainer: {
    minHeight: tokens.layout.minTouchTarget,
    borderRadius: tokens.radius.sm,
    paddingHorizontal: tokens.space['3'],
    justifyContent: 'center',
  },
  input: {
    paddingVertical: tokens.space['2'],
  },
});

import { type ReactNode, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  type PressableProps,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { AppText, type TextTone } from '@/shared/ui/AppText';

export type ButtonVariant = 'primary' | 'secondary' | 'text' | 'destructive';

export interface ButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  label: string;
  variant?: ButtonVariant;
  loading?: boolean;
  icon?: ReactNode;
  fullWidth?: boolean;
  style?: ViewStyle;
}

/** Accessible button implementing Brand Book variants, 48dp touch targets, and focus ring. */
export function Button({
  label,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  fullWidth = false,
  accessibilityLabel,
  style,
  onFocus,
  onBlur,
  onHoverIn,
  onHoverOut,
  ...rest
}: ButtonProps) {
  const { colors } = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const isDisabled = Boolean(disabled || loading);

  const labelTone: Record<ButtonVariant, TextTone> = {
    primary: isDisabled ? 'tertiary' : 'onBrand',
    secondary: isDisabled ? 'tertiary' : 'primary',
    text: isDisabled ? 'tertiary' : 'brand',
    destructive: isDisabled ? 'tertiary' : 'onBrand',
  };

  const spinnerColor =
    variant === 'secondary' || variant === 'text' ? colors['brand-text'] : colors['text-on-brand'];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onFocus={(event) => {
        setIsFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setIsFocused(false);
        onBlur?.(event);
      }}
      onHoverIn={(event) => {
        setIsHovered(true);
        onHoverIn?.(event);
      }}
      onHoverOut={(event) => {
        setIsHovered(false);
        onHoverOut?.(event);
      }}
      style={({ pressed }) => {
        let backgroundColor = 'transparent';
        let borderColor = 'transparent';
        let borderWidth: number = tokens.space['0'];

        if (variant === 'primary') {
          if (isDisabled) {
            backgroundColor = colors['surface-sunken'];
          } else if (pressed) {
            backgroundColor = colors['brand-pressed'];
          } else if (isHovered) {
            backgroundColor = colors['brand-hover'];
          } else {
            backgroundColor = colors.brand;
          }
        } else if (variant === 'secondary') {
          borderWidth = tokens.border.hairline;
          borderColor = isDisabled ? colors['border-subtle'] : colors['border-strong'];
          if (isDisabled || pressed || isHovered) {
            backgroundColor = colors['surface-sunken'];
          } else {
            backgroundColor = colors.surface;
          }
        } else if (variant === 'text') {
          if (!isDisabled && (pressed || isHovered)) {
            backgroundColor = colors['brand-subtle'];
          }
        } else if (variant === 'destructive') {
          if (isDisabled) {
            backgroundColor = colors['surface-sunken'];
          } else if (pressed || isHovered) {
            backgroundColor = colors['error-subtle'];
          } else {
            backgroundColor = colors.error;
          }
        }

        const focusStyle: ViewStyle = isFocused
          ? {
              outlineColor: colors['focus-ring'],
              outlineWidth: tokens.border.focus,
              outlineOffset: tokens.border.focus,
              outlineStyle: 'solid',
            }
          : {};

        return [
          styles.base,
          {
            backgroundColor,
            borderColor,
            borderWidth,
            alignSelf: fullWidth ? 'stretch' : 'flex-start',
          },
          focusStyle,
          style,
        ];
      }}
      {...rest}
    >
      {({ pressed }) => {
        const effectiveTone: TextTone =
          variant === 'destructive' && !isDisabled && (pressed || isHovered)
            ? 'error'
            : labelTone[variant];

        return (
          <View style={styles.content}>
            {loading ? (
              <ActivityIndicator size="small" color={spinnerColor} />
            ) : icon ? (
              <View style={styles.iconSlot}>{icon}</View>
            ) : null}
            <AppText variant="label" tone={effectiveTone} numberOfLines={1}>
              {label}
            </AppText>
          </View>
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: tokens.layout.minTouchTarget,
    minWidth: tokens.layout.minTouchTarget,
    borderRadius: tokens.radius.sm,
    paddingHorizontal: tokens.space['5'],
    paddingVertical: tokens.space['3'],
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space['2'],
  },
  iconSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

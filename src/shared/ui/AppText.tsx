import { Text, type TextProps } from 'react-native';

import { getTextStyle, type TextVariant, useTheme } from '@/core/theme';

export type TextTone =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'brand'
  | 'onBrand'
  | 'error'
  | 'success'
  | 'warning'
  | 'info';

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  tone?: TextTone;
}

/**
 * Accessible text primitive bound to Manrope typography and semantic theme colors.
 * Text is non-selectable by default so UI chrome behaves like an app on web
 * (no text caret or I-beam cursor); pass `selectable` for copyable content.
 */
export function AppText({
  variant = 'body',
  tone = 'primary',
  selectable = false,
  style,
  children,
  ...rest
}: AppTextProps) {
  const { colors } = useTheme();

  const toneColorMap: Record<TextTone, string> = {
    primary: colors['text-primary'],
    secondary: colors['text-secondary'],
    tertiary: colors['text-tertiary'],
    brand: colors['brand-text'],
    onBrand: colors['text-on-brand'],
    error: colors.error,
    success: colors.success,
    warning: colors.warning,
    info: colors.info,
  };

  return (
    <Text
      selectable={selectable}
      style={[getTextStyle(variant), { color: toneColorMap[tone] }, style]}
      {...rest}
    >
      {children}
    </Text>
  );
}

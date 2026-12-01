import { StyleSheet, View, type ViewProps } from 'react-native';

import { tokens, useTheme } from '@/core/theme';

export type SurfaceVariant = 'default' | 'raised' | 'sunken';

export interface SurfaceCardProps extends ViewProps {
  variant?: SurfaceVariant;
  padded?: boolean;
}

/** Flat, token-driven card container respecting light/dark surface hierarchy. */
export function SurfaceCard({
  variant = 'default',
  padded = true,
  style,
  children,
  ...rest
}: SurfaceCardProps) {
  const { colors } = useTheme();

  const backgroundColorMap: Record<SurfaceVariant, string> = {
    default: colors.surface,
    raised: colors['surface-raised'],
    sunken: colors['surface-sunken'],
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: backgroundColorMap[variant],
          borderColor: colors['border-subtle'],
          padding: padded ? tokens.space['5'] : tokens.space['0'],
        },
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: tokens.border.hairline,
    borderRadius: tokens.radius.lg,
  },
});

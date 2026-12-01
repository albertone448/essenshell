import { type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { AppText, type TextTone } from '@/shared/ui/AppText';

export type StatusBadgeVariant = 'success' | 'warning' | 'error' | 'info' | 'neutral';

export interface StatusBadgeProps {
  label: string;
  variant?: StatusBadgeVariant;
  icon?: ReactNode;
  style?: ViewStyle;
}

/** Semantic status pill pairing subtle background, readable text, and optional icon. */
export function StatusBadge({ label, variant = 'neutral', icon, style }: StatusBadgeProps) {
  const { colors } = useTheme();

  const bgMap: Record<StatusBadgeVariant, string> = {
    success: colors['success-subtle'],
    warning: colors['warning-subtle'],
    error: colors['error-subtle'],
    info: colors['info-subtle'],
    neutral: colors['surface-sunken'],
  };

  const toneMap: Record<StatusBadgeVariant, TextTone> = {
    success: 'success',
    warning: 'warning',
    error: 'error',
    info: 'info',
    neutral: 'secondary',
  };

  return (
    <View
      accessibilityRole="text"
      style={[styles.badge, { backgroundColor: bgMap[variant] }, style]}
    >
      {icon ? <View style={styles.iconSlot}>{icon}</View> : null}
      <AppText variant="caption" tone={toneMap[variant]}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: tokens.space['1'],
    borderRadius: tokens.radius.full,
    paddingHorizontal: tokens.space['3'],
    paddingVertical: tokens.space['1'],
  },
  iconSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { SurfaceCard } from '@/shared/ui/SurfaceCard';

export interface EmptyStateProps {
  title: string;
  description: string;
  icon?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
}

/** Standard empty-state panel matching Brand Book guidance. */
export function EmptyState({ title, description, icon, actionLabel, onAction }: EmptyStateProps) {
  const { colors } = useTheme();

  return (
    <SurfaceCard style={styles.card}>
      {icon ? (
        <View style={[styles.iconContainer, { backgroundColor: colors['brand-subtle'] }]}>
          {icon}
        </View>
      ) : null}
      <AppText variant="title-3" tone="primary" style={styles.centeredText}>
        {title}
      </AppText>
      <AppText variant="body-sm" tone="secondary" style={styles.centeredText}>
        {description}
      </AppText>
      {actionLabel && onAction ? (
        <View style={styles.actionWrapper}>
          <Button label={actionLabel} onPress={onAction} />
        </View>
      ) : null}
    </SurfaceCard>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    gap: tokens.space['3'],
    paddingVertical: tokens.space['8'],
    paddingHorizontal: tokens.space['6'],
  },
  iconContainer: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    borderRadius: tokens.radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centeredText: {
    textAlign: 'center',
  },
  actionWrapper: {
    marginTop: tokens.space['2'],
  },
});

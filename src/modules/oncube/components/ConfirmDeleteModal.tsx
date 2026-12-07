import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { type OnCubeSolve } from '@/modules/oncube/types';
import { formatDurationMs } from '@/modules/oncube/utils/timeFormatUtils';
import { AppText, Button } from '@/shared/ui';

export interface ConfirmDeleteModalProps {
  solve: OnCubeSolve | null;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Accessible confirmation dialog before permanently deleting a saved solve. */
export function ConfirmDeleteModal({
  solve,
  deleting,
  onCancel,
  onConfirm,
}: ConfirmDeleteModalProps) {
  const { colors } = useTheme();

  return (
    <Modal visible={Boolean(solve)} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={deleting ? undefined : onCancel}>
        <Pressable
          style={[
            styles.dialog,
            {
              backgroundColor: colors['surface-raised'],
              borderColor: colors['border-subtle'],
            },
          ]}
          onPress={(event) => event.stopPropagation()}
        >
          <AppText variant="title-3">¿Eliminar este tiempo?</AppText>

          {solve ? (
            <View style={styles.details}>
              <AppText variant="title-2" style={styles.tabular}>
                {formatDurationMs(solve.duration_ms, { unit: true })}
              </AppText>
              <AppText variant="caption" tone="secondary" numberOfLines={2}>
                {solve.scramble}
              </AppText>
            </View>
          ) : null}

          <AppText variant="body-sm" tone="secondary">
            Esta acción elimina el registro y recalcula tus métricas.
          </AppText>

          <View style={styles.actions}>
            <Button label="Cancelar" variant="secondary" disabled={deleting} onPress={onCancel} />
            <Button label="Eliminar" variant="destructive" loading={deleting} onPress={onConfirm} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(14, 28, 21, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: tokens.space['4'],
  },
  dialog: {
    width: '100%',
    maxWidth: 400,
    borderRadius: tokens.radius.lg,
    borderWidth: tokens.border.hairline,
    padding: tokens.space['5'],
    gap: tokens.space['3'],
  },
  details: {
    gap: tokens.space['1'],
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: tokens.space['2'],
    marginTop: tokens.space['2'],
  },
});

import { X } from 'lucide-react-native';
import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  useWindowDimensions,
  View,
} from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { type OnCubeManageablePuzzle } from '@/modules/oncube/types';
import { AppText } from '@/shared/ui';

export interface ManagePuzzlesModalProps {
  visible: boolean;
  puzzles: readonly OnCubeManageablePuzzle[];
  onClose: () => void;
  onTogglePuzzle: (puzzle: OnCubeManageablePuzzle, enabled: boolean) => Promise<void>;
}

/** Sheet/modal allowing the user to enable or disable puzzles without losing historical solves. */
export function ManagePuzzlesModal({
  visible,
  puzzles,
  onClose,
  onTogglePuzzle,
}: ManagePuzzlesModalProps) {
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const isDesktop = width >= tokens.breakpoint.medium;

  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleToggle = async (puzzle: OnCubeManageablePuzzle, nextEnabled: boolean) => {
    setError(null);
    setBusyId(puzzle.id);
    try {
      await onTogglePuzzle(puzzle, nextEnabled);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos actualizar este cubo.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, isDesktop ? styles.backdropCenter : styles.backdropBottom]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar gestión de cubos"
          style={StyleSheet.absoluteFill}
          onPress={onClose}
        />
        <View
          style={[
            styles.sheet,
            isDesktop ? styles.sheetDesktop : styles.sheetMobile,
            {
              backgroundColor: colors['surface-raised'],
              borderColor: colors['border-subtle'],
            },
          ]}
        >
          <View style={styles.header}>
            <AppText variant="title-2">Cubos</AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar gestión de cubos"
              onPress={onClose}
              style={styles.closeBtn}
            >
              <X
                size={tokens.icon.size.md}
                strokeWidth={tokens.icon.strokeWidth}
                color={colors['text-secondary']}
              />
            </Pressable>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.body} nestedScrollEnabled>
            <AppText variant="body-sm" tone="secondary">
              Activa los cubos que quieras usar. Desactivar un cubo lo oculta de tu lista sin borrar
              sus tiempos ni métricas.
            </AppText>

            {error ? (
              <AppText variant="body-sm" tone="error">
                {error}
              </AppText>
            ) : null}

            <View style={styles.list}>
              {puzzles.map((puzzle) => {
                const isBusy = busyId === puzzle.id;
                return (
                  <View
                    key={puzzle.id}
                    style={[
                      styles.row,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors['border-subtle'],
                      },
                    ]}
                  >
                    <View style={styles.rowText}>
                      <AppText variant="body-strong">{puzzle.name}</AppText>
                      <AppText variant="caption" tone="secondary">
                        {puzzle.enabled ? 'Activo' : 'Oculto'}
                      </AppText>
                    </View>

                    <Switch
                      accessibilityLabel={`Activar cubo ${puzzle.name}`}
                      value={puzzle.enabled}
                      disabled={isBusy}
                      onValueChange={(value) => {
                        void handleToggle(puzzle, value);
                      }}
                      trackColor={{
                        false: colors['border-subtle'],
                        true: colors.brand,
                      }}
                      thumbColor={colors['surface-raised']}
                    />
                  </View>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(14, 28, 21, 0.5)',
  },
  backdropCenter: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: tokens.space['4'],
  },
  backdropBottom: {
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
    maxHeight: '85%',
    borderWidth: tokens.border.hairline,
    overflow: 'hidden',
  },
  sheetDesktop: {
    maxWidth: 460,
    borderRadius: tokens.radius.lg,
  },
  sheetMobile: {
    borderTopLeftRadius: tokens.radius.xl,
    borderTopRightRadius: tokens.radius.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: tokens.space['5'],
    paddingTop: tokens.space['4'],
    paddingBottom: tokens.space['3'],
  },
  closeBtn: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tokens.radius.full,
  },
  scroll: {
    flexShrink: 1,
  },
  body: {
    paddingHorizontal: tokens.space['5'],
    paddingBottom: tokens.space['6'],
    gap: tokens.space['4'],
  },
  list: {
    gap: tokens.space['2'],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: tokens.space['4'],
    paddingVertical: tokens.space['3'],
    borderRadius: tokens.radius.md,
    borderWidth: tokens.border.hairline,
    minHeight: 60,
  },
  rowText: {
    gap: tokens.space['0.5'],
  },
});

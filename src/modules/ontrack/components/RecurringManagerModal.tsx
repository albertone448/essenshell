import { Pencil, Repeat, Trash2, X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { resolveItemAccentColor } from '@/modules/ontrack/components/colorHelpers';
import { type OnTrackItem, type OnTrackSeries, type OnTrackType } from '@/modules/ontrack/types';
import { formatDateHeadingEs, formatTime12hEs } from '@/modules/ontrack/utils/dateUtils';
import { formatRRuleEs } from '@/modules/ontrack/utils/rruleUtils';
import { AppText, Button, EmptyState, StatusBadge, SurfaceCard } from '@/shared/ui';

export interface RecurringManagerModalProps {
  visible: boolean;
  series: readonly OnTrackSeries[];
  items: readonly OnTrackItem[];
  typesById: ReadonlyMap<string, OnTrackType>;
  todayIso: string;
  onClose: () => void;
  onEditSeries: (series: OnTrackSeries) => void;
  onDeleteSeries: (seriesId: string) => Promise<void>;
}

/**
 * Secondary management screen for active recurring series, separated into
 * Tareas recurrentes and Eventos recurrentes.
 */
export function RecurringManagerModal({
  visible,
  series,
  items,
  typesById,
  todayIso,
  onClose,
  onEditSeries,
  onDeleteSeries,
}: RecurringManagerModalProps) {
  const { width } = useWindowDimensions();
  const { colors, colorScheme } = useTheme();
  const isDesktop = width >= tokens.breakpoint.medium;

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const taskSeries = series.filter((s) => s.kind === 'task');
  const eventSeries = series.filter((s) => s.kind === 'event');

  const getNextOccurrenceDate = (seriesId: string): string | null => {
    const upcoming = items
      .filter(
        (item) =>
          item.series_id === seriesId &&
          item.status === 'pending' &&
          item.due_date &&
          item.due_date >= todayIso,
      )
      .sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? ''));
    return upcoming[0]?.due_date ?? null;
  };

  const handleConfirmDelete = async (seriesId: string) => {
    setDeletingId(seriesId);
    try {
      await onDeleteSeries(seriesId);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const renderSeriesCard = (s: OnTrackSeries) => {
    const type = s.type_id ? typesById.get(s.type_id) : undefined;
    const accent = resolveItemAccentColor(type, s.cadence, colorScheme);
    const nextDate = getNextOccurrenceDate(s.id);
    const timeLabel = formatTime12hEs(s.due_time);
    const isConfirming = confirmDeleteId === s.id;

    return (
      <SurfaceCard key={s.id} style={styles.seriesCard}>
        <View style={styles.seriesHeader}>
          <View style={styles.seriesTitleRow}>
            <View style={[styles.dot, { backgroundColor: accent }]} />
            <AppText variant="body-strong" style={styles.seriesTitle}>
              {s.title}
            </AppText>
          </View>
          <StatusBadge variant="neutral" label={s.cadence === 'routine' ? 'Rutina' : 'Puntual'} />
        </View>

        <AppText variant="body-sm" tone="secondary">
          {formatRRuleEs(s.rrule)}
          {timeLabel ? ` · ${timeLabel}` : ''}
          {type ? ` · ${type.name}` : ''}
        </AppText>

        <AppText variant="caption" tone="tertiary">
          {nextDate
            ? `Próxima ocurrencia: ${formatDateHeadingEs(nextDate, todayIso)}`
            : 'Sin ocurrencias próximas en el horizonte'}
        </AppText>

        {isConfirming ? (
          <View style={styles.confirmRow}>
            <AppText variant="caption" tone="error" style={styles.confirmCopy}>
              ¿Eliminar esta serie? Se borrarán las futuras pendientes y se conservará el historial.
            </AppText>
            <View style={styles.actionsRow}>
              <Button
                label="Sí, eliminar"
                variant="destructive"
                loading={deletingId === s.id}
                onPress={() => void handleConfirmDelete(s.id)}
              />
              <Button
                label="Cancelar"
                variant="secondary"
                disabled={deletingId === s.id}
                onPress={() => setConfirmDeleteId(null)}
              />
            </View>
          </View>
        ) : (
          <View style={styles.actionsRow}>
            <Button
              label="Editar serie"
              variant="secondary"
              icon={<Pencil size={14} color={colors['text-primary']} />}
              onPress={() => onEditSeries(s)}
            />
            <Button
              label="Eliminar"
              variant="secondary"
              icon={<Trash2 size={14} color={colors.error} />}
              onPress={() => setConfirmDeleteId(s.id)}
            />
          </View>
        )}
      </SurfaceCard>
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={[styles.backdrop, isDesktop ? styles.backdropCenter : styles.backdropBottom]}
        onPress={onClose}
      >
        <Pressable
          style={[
            styles.sheet,
            isDesktop ? styles.sheetDesktop : styles.sheetMobile,
            { backgroundColor: colors['surface-raised'], borderColor: colors['border-subtle'] },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.header}>
            <AppText variant="title-2">Recurrentes</AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar recurrentes"
              onPress={onClose}
              style={styles.closeButton}
            >
              <X size={tokens.icon.size.md} color={colors['text-secondary']} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            {series.length === 0 ? (
              <EmptyState
                title="Sin series recurrentes"
                description="Cuando crees una tarea o evento con repetición, aparecerá aquí para editarlo o detenerlo."
                icon={
                  <Repeat
                    size={tokens.icon.size.lg}
                    strokeWidth={tokens.icon.strokeWidth}
                    color={colors['brand-text']}
                  />
                }
              />
            ) : (
              <>
                {taskSeries.length > 0 ? (
                  <View style={styles.group}>
                    <AppText variant="overline" tone="secondary">
                      TAREAS RECURRENTES ({taskSeries.length})
                    </AppText>
                    {taskSeries.map(renderSeriesCard)}
                  </View>
                ) : null}

                {eventSeries.length > 0 ? (
                  <View style={styles.group}>
                    <AppText variant="overline" tone="secondary">
                      EVENTOS RECURRENTES ({eventSeries.length})
                    </AppText>
                    {eventSeries.map(renderSeriesCard)}
                  </View>
                ) : null}
              </>
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(14, 28, 21, 0.45)',
  },
  backdropBottom: {
    justifyContent: 'flex-end',
  },
  backdropCenter: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: tokens.space['4'],
  },
  sheet: {
    borderWidth: tokens.border.hairline,
    maxHeight: '90%',
  },
  sheetMobile: {
    borderTopLeftRadius: tokens.radius.xl,
    borderTopRightRadius: tokens.radius.xl,
    padding: tokens.space['5'],
  },
  sheetDesktop: {
    width: '100%',
    maxWidth: 600,
    borderRadius: tokens.radius.xl,
    padding: tokens.space['6'],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: tokens.space['3'],
  },
  closeButton: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    gap: tokens.space['5'],
    paddingBottom: tokens.space['4'],
  },
  group: {
    gap: tokens.space['2'],
  },
  seriesCard: {
    gap: tokens.space['2'],
  },
  seriesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space['2'],
  },
  seriesTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
    flex: 1,
  },
  seriesTitle: {
    flex: 1,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: tokens.radius.full,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space['2'],
    paddingTop: tokens.space['1'],
  },
  confirmRow: {
    gap: tokens.space['2'],
    paddingTop: tokens.space['1'],
  },
  confirmCopy: {
    lineHeight: 18,
  },
});

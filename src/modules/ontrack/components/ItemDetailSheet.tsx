import {
  Bell,
  Calendar,
  CalendarSync,
  Clock,
  Pencil,
  RotateCcw,
  Slash,
  Trash2,
  X,
} from 'lucide-react-native';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { resolveItemAccentColor } from '@/modules/ontrack/components/colorHelpers';
import { type OnTrackItem, type OnTrackType } from '@/modules/ontrack/types';
import { formatAlertConfigEs } from '@/modules/ontrack/utils/alertUtils';
import { formatDateHeadingEs, formatTime12hEs } from '@/modules/ontrack/utils/dateUtils';
import { AppText, Button, LinkifiedText, StatusBadge } from '@/shared/ui';

export interface ItemDetailSheetProps {
  item: OnTrackItem | null;
  type?: OnTrackType;
  subscriptionName?: string;
  todayIso: string;
  defaultAlertTime: string;
  onClose: () => void;
  onEdit: (item: OnTrackItem) => void;
  onOmit: (item: OnTrackItem) => void;
  onRevert: (item: OnTrackItem) => void;
  onDelete: (item: OnTrackItem) => void;
}

/**
 * Detail sheet (bottom sheet on mobile, centered modal on desktop) displaying
 * full notes, alerts, and safe secondary actions (Edit, Omit, Revert, Delete).
 */
export function ItemDetailSheet({
  item,
  type,
  subscriptionName,
  todayIso,
  defaultAlertTime,
  onClose,
  onEdit,
  onOmit,
  onRevert,
  onDelete,
}: ItemDetailSheetProps) {
  const { width } = useWindowDimensions();
  const { colors, colorScheme } = useTheme();

  if (!item) {
    return null;
  }

  const isDesktop = width >= tokens.breakpoint.medium;
  const accent = resolveItemAccentColor(type, item.cadence, colorScheme);
  const timeLabel = formatTime12hEs(item.due_time);
  const isFinished = item.status === 'completed' || item.status === 'omitted';

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, isDesktop ? styles.backdropCenter : styles.backdropBottom]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar detalle"
          style={StyleSheet.absoluteFill}
          onPress={onClose}
        />
        <View
          style={[
            styles.sheet,
            isDesktop ? styles.sheetDesktop : styles.sheetMobile,
            { backgroundColor: colors['surface-raised'], borderColor: colors['border-subtle'] },
          ]}
        >
          <View style={styles.header}>
            <View style={styles.headerBadges}>
              <View style={[styles.colorDot, { backgroundColor: accent }]} />
              <AppText variant="caption" tone="secondary">
                {item.kind === 'task' ? 'TAREA' : 'EVENTO'}
                {type ? ` · ${type.name.toUpperCase()}` : ''}
              </AppText>
              <StatusBadge
                variant="neutral"
                label={item.cadence === 'routine' ? 'Rutina' : 'Puntual'}
              />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar detalle"
              onPress={onClose}
              style={styles.closeButton}
            >
              <X size={tokens.icon.size.md} color={colors['text-secondary']} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            <AppText variant="title-2">{item.title}</AppText>

            {item.status === 'completed' ? (
              <StatusBadge variant="success" label="Hecha" />
            ) : item.status === 'omitted' ? (
              <StatusBadge variant="warning" label="Omitida" />
            ) : null}

            {item.subscription_id ? (
              <View
                style={[
                  styles.syncBanner,
                  {
                    backgroundColor: colors['surface-sunken'],
                    borderColor: colors['border-subtle'],
                  },
                ]}
              >
                <CalendarSync size={tokens.icon.size.sm} color={colors['brand-text']} />
                <AppText variant="caption" tone="secondary" style={styles.syncBannerText}>
                  Sincronizado desde {subscriptionName ?? 'calendario externo'}. Los cambios de
                  fecha u hora se actualizan automáticamente.
                </AppText>
              </View>
            ) : null}

            <View style={styles.metaList}>
              <View style={styles.metaItem}>
                <Calendar size={tokens.icon.size.sm} color={colors['text-secondary']} />
                <AppText variant="body-sm" tone="secondary">
                  {item.due_date ? formatDateHeadingEs(item.due_date, todayIso) : 'Sin fecha'}
                </AppText>
              </View>

              {timeLabel ? (
                <View style={styles.metaItem}>
                  <Clock size={tokens.icon.size.sm} color={colors['text-secondary']} />
                  <AppText variant="body-sm" tone="secondary">
                    {timeLabel}
                  </AppText>
                </View>
              ) : null}
            </View>

            {item.alerts_config.length > 0 ? (
              <View style={styles.block}>
                <View style={styles.metaItem}>
                  <Bell size={tokens.icon.size.sm} color={colors['text-secondary']} />
                  <AppText variant="label">Avisos</AppText>
                </View>
                {item.alerts_config.map((alert, index) => (
                  <AppText key={index} variant="body-sm" tone="secondary">
                    • {formatAlertConfigEs(alert, defaultAlertTime)}
                  </AppText>
                ))}
              </View>
            ) : null}

            {item.notes ? (
              <View
                style={[
                  styles.notesBox,
                  {
                    backgroundColor: colors['surface-sunken'],
                    borderColor: colors['border-subtle'],
                  },
                ]}
              >
                <AppText variant="caption" tone="tertiary">
                  NOTAS
                </AppText>
                <LinkifiedText variant="body-sm" text={item.notes} />
              </View>
            ) : null}

            <View style={styles.actions}>
              {!item.subscription_id ? (
                <Button
                  label="Editar"
                  variant="secondary"
                  icon={<Pencil size={tokens.icon.size.sm} color={colors['text-primary']} />}
                  onPress={() => onEdit(item)}
                />
              ) : null}

              {item.kind === 'task' && !isFinished ? (
                <Button
                  label="Omitir"
                  variant="secondary"
                  icon={<Slash size={tokens.icon.size.sm} color={colors['text-primary']} />}
                  onPress={() => onOmit(item)}
                />
              ) : null}

              {item.kind === 'task' && isFinished ? (
                <Button
                  label="Volver a pendiente"
                  variant="secondary"
                  icon={<RotateCcw size={tokens.icon.size.sm} color={colors['text-primary']} />}
                  onPress={() => onRevert(item)}
                />
              ) : null}

              <Button
                label="Eliminar"
                variant="destructive"
                icon={<Trash2 size={tokens.icon.size.sm} color={colors['text-on-brand']} />}
                onPress={() => onDelete(item)}
              />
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
    maxHeight: '85%',
  },
  sheetMobile: {
    borderTopLeftRadius: tokens.radius.xl,
    borderTopRightRadius: tokens.radius.xl,
    padding: tokens.space['5'],
  },
  sheetDesktop: {
    width: '100%',
    maxWidth: 520,
    borderRadius: tokens.radius.xl,
    padding: tokens.space['6'],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: tokens.space['3'],
  },
  headerBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
    flexWrap: 'wrap',
  },
  colorDot: {
    width: 10,
    height: 10,
    borderRadius: tokens.radius.full,
  },
  closeButton: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    gap: tokens.space['4'],
  },
  metaList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space['4'],
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['1'],
  },
  block: {
    gap: tokens.space['1'],
  },
  notesBox: {
    borderWidth: tokens.border.hairline,
    borderRadius: tokens.radius.md,
    padding: tokens.space['3'],
    gap: tokens.space['1'],
  },
  syncBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
    borderWidth: tokens.border.hairline,
    borderRadius: tokens.radius.md,
    paddingHorizontal: tokens.space['3'],
    paddingVertical: tokens.space['2'],
  },
  syncBannerText: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space['2'],
    paddingTop: tokens.space['2'],
  },
});

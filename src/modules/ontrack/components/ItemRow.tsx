import { CalendarSync, Check, FileText, Repeat } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { resolveItemAccentColor } from '@/modules/ontrack/components/colorHelpers';
import { type OnTrackItem, type OnTrackType } from '@/modules/ontrack/types';
import { formatOverdueLabelEs, formatTime12hEs } from '@/modules/ontrack/utils/dateUtils';
import { AppText } from '@/shared/ui';

export interface ItemRowProps {
  item: OnTrackItem;
  type?: OnTrackType;
  subscriptionName?: string;
  todayIso: string;
  isOverdue?: boolean;
  onToggleComplete?: (item: OnTrackItem) => void;
  onPress: (item: OnTrackItem) => void;
}

/**
 * Shared row component for Lista and Calendario.
 * Tasks show a >=48dp tactile checkbox; events show a vertical color bar.
 * Punctual items use strong color + semibold primary text; routines use muted color + regular secondary text.
 */
export function ItemRow({
  item,
  type,
  subscriptionName,
  todayIso,
  isOverdue = false,
  onToggleComplete,
  onPress,
}: ItemRowProps) {
  const { colors, colorScheme } = useTheme();

  const isCompleted = item.status === 'completed';
  const isOmitted = item.status === 'omitted';
  const isFinished = isCompleted || isOmitted;

  const accentColor = isOverdue
    ? colors.error
    : resolveItemAccentColor(type, item.cadence, colorScheme);

  const timeLabel = formatTime12hEs(item.due_time);
  const metaParts: string[] = [];
  if (timeLabel) {
    metaParts.push(timeLabel);
  }
  if (type) {
    metaParts.push(type.name);
  }
  if (subscriptionName) {
    metaParts.push(subscriptionName);
  }
  if (isOverdue && item.due_date) {
    metaParts.push(formatOverdueLabelEs(item.due_date, todayIso));
  }
  if (isOmitted) {
    metaParts.push('Omitida');
  }

  return (
    <View
      style={[
        styles.row,
        {
          backgroundColor: colors.surface,
          borderColor: isOverdue ? colors['error-subtle'] : colors['border-subtle'],
        },
      ]}
    >
      {item.kind === 'task' ? (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: isCompleted }}
          accessibilityLabel={
            isCompleted ? `Desmarcar tarea ${item.title}` : `Completar tarea ${item.title}`
          }
          onPress={() => onToggleComplete?.(item)}
          style={styles.checkboxHitTarget}
        >
          <View
            style={[
              styles.checkboxVisual,
              {
                borderColor: isFinished ? colors['border-strong'] : accentColor,
                backgroundColor: isCompleted ? accentColor : 'transparent',
              },
            ]}
          >
            {isCompleted ? (
              <Check size={14} strokeWidth={2.5} color={colors['text-on-brand']} />
            ) : null}
          </View>
        </Pressable>
      ) : (
        <View style={styles.eventBarSlot}>
          <View style={[styles.eventBar, { backgroundColor: accentColor }]} />
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${item.kind === 'task' ? 'Tarea' : 'Evento'}: ${item.title}`}
        onPress={() => onPress(item)}
        style={styles.contentButton}
      >
        <View style={styles.titleRow}>
          <AppText
            variant={item.cadence === 'punctual' && !isFinished ? 'body-strong' : 'body'}
            tone={isFinished ? 'tertiary' : item.cadence === 'punctual' ? 'primary' : 'secondary'}
            numberOfLines={2}
            style={[styles.titleText, isFinished ? styles.strikethrough : undefined]}
          >
            {item.title}
          </AppText>
        </View>

        {metaParts.length > 0 || item.series_id || item.subscription_id || item.notes ? (
          <View style={styles.metaRow}>
            {metaParts.length > 0 ? (
              <AppText
                variant="caption"
                tone={isOverdue ? 'error' : 'tertiary'}
                numberOfLines={1}
                style={styles.metaText}
              >
                {metaParts.join(' · ')}
              </AppText>
            ) : null}

            <View style={styles.indicators}>
              {item.subscription_id ? (
                <CalendarSync
                  size={12}
                  strokeWidth={tokens.icon.strokeWidth}
                  color={colors['text-tertiary']}
                />
              ) : null}
              {item.series_id ? (
                <Repeat
                  size={12}
                  strokeWidth={tokens.icon.strokeWidth}
                  color={colors['text-tertiary']}
                />
              ) : null}
              {item.notes ? (
                <FileText
                  size={12}
                  strokeWidth={tokens.icon.strokeWidth}
                  color={colors['text-tertiary']}
                />
              ) : null}
            </View>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: tokens.border.hairline,
    borderRadius: tokens.radius.md,
    minHeight: 54,
    paddingRight: tokens.space['3'],
  },
  checkboxHitTarget: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxVisual: {
    width: 22,
    height: 22,
    borderRadius: tokens.radius.xs,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventBarSlot: {
    width: tokens.space['6'],
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'stretch',
    paddingVertical: tokens.space['2'],
  },
  eventBar: {
    width: 4,
    flex: 1,
    minHeight: 28,
    borderRadius: tokens.radius.full,
  },
  contentButton: {
    flex: 1,
    paddingVertical: tokens.space['2'],
    gap: tokens.space['0.5'],
    justifyContent: 'center',
    minHeight: tokens.layout.minTouchTarget,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
  },
  titleText: {
    flex: 1,
  },
  strikethrough: {
    textDecorationLine: 'line-through',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space['2'],
  },
  metaText: {
    flexShrink: 1,
  },
  indicators: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['1'],
  },
});

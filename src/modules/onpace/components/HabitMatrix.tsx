import { Pressable, StyleSheet, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { type OnPaceHabit } from '@/modules/onpace/types';
import { buildMonthDays, getDayState } from '@/modules/onpace/utils/monthUtils';
import { AppText } from '@/shared/ui';

export interface HabitMatrixProps {
  monthStart: string;
  todayIso: string;
  selectedDayIso: string;
  habits: readonly OnPaceHabit[];
  loggedKeySet: ReadonlySet<string>;
  /** Exact width of the days grid (matches PulseChart gridWidth). */
  gridWidth: number;
  onSelectDay: (isoDate: string) => void;
  onToggleHabit: (habitId: string, isoDate: string) => void;
}

export const MATRIX_ROW_HEIGHT = 34;
export const MATRIX_HEADER_HEIGHT = 30;

/** Fixed left column rendering habit labels aligned with HabitMatrix rows. */
export function HabitMatrixLabels({
  habits,
  width,
}: {
  habits: readonly OnPaceHabit[];
  width: number;
}) {
  return (
    <View style={{ width }}>
      <View style={styles.headerSpacer}>
        <AppText variant="caption" tone="tertiary">
          HÁBITO
        </AppText>
      </View>
      {habits.map((habit) => (
        <View key={habit.id} style={styles.labelRow}>
          <AppText variant="body-sm" numberOfLines={1} style={styles.labelText}>
            {habit.name}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/**
 * Graph-paper habit matrix (days 1..D) rendered as filled square cells (no checkmarks).
 * Future days are dimmed and locked; past months are strictly read-only.
 */
export function HabitMatrixGrid({
  monthStart,
  todayIso,
  selectedDayIso,
  habits,
  loggedKeySet,
  gridWidth,
  onSelectDay,
  onToggleHabit,
}: HabitMatrixProps) {
  const { colors } = useTheme();
  const days = buildMonthDays(monthStart);

  if (gridWidth <= 0 || days.length === 0) {
    return null;
  }

  const colWidth = gridWidth / days.length;
  const squareSize = Math.max(12, Math.min(22, Math.floor(colWidth - 4)));

  return (
    <View style={{ width: gridWidth }}>
      {/* Day numbers header (1..D) */}
      <View style={styles.row}>
        {days.map((isoDate, idx) => {
          const dayState = getDayState(isoDate, todayIso);
          const isSelected = isoDate === selectedDayIso;
          const isToday = isoDate === todayIso;
          const isFuture = dayState === 'future';

          return (
            <Pressable
              key={isoDate}
              disabled={isFuture}
              accessibilityRole="button"
              accessibilityLabel={`Día ${idx + 1}`}
              accessibilityState={{ selected: isSelected, disabled: isFuture }}
              onPress={() => onSelectDay(isoDate)}
              style={[
                styles.headerCell,
                {
                  width: colWidth,
                  backgroundColor: isSelected ? colors['brand-subtle'] : 'transparent',
                },
              ]}
            >
              <AppText
                variant="caption"
                tone={isSelected || isToday ? 'brand' : isFuture ? 'tertiary' : 'secondary'}
                style={[styles.dayNumText, isFuture ? styles.dimmed : undefined]}
              >
                {idx + 1}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {/* Habit rows */}
      {habits.map((habit) => (
        <View key={habit.id} style={styles.row}>
          {days.map((isoDate, idx) => {
            const dayState = getDayState(isoDate, todayIso);
            const isEditable = dayState === 'editable';
            const isFuture = dayState === 'future';
            const isChecked = loggedKeySet.has(`${habit.id}:${isoDate}`);
            const isSelectedCol = isoDate === selectedDayIso;

            return (
              <Pressable
                key={isoDate}
                disabled={!isEditable}
                accessibilityRole="checkbox"
                accessibilityLabel={`${habit.name}, día ${idx + 1}`}
                accessibilityState={{ checked: isChecked, disabled: !isEditable }}
                onPress={() => onToggleHabit(habit.id, isoDate)}
                style={[
                  styles.cellSlot,
                  {
                    width: colWidth,
                    backgroundColor: isSelectedCol ? colors['surface-sunken'] : 'transparent',
                  },
                ]}
              >
                <View
                  style={[
                    styles.square,
                    {
                      width: squareSize,
                      height: squareSize,
                      backgroundColor: isChecked
                        ? colors.brand
                        : isFuture
                          ? 'transparent'
                          : colors.surface,
                      borderColor: isChecked
                        ? colors.brand
                        : isFuture
                          ? colors['border-subtle']
                          : colors['border-strong'],
                      opacity: isFuture ? 0.35 : 1,
                    },
                  ]}
                />
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  headerSpacer: {
    height: MATRIX_HEADER_HEIGHT,
    justifyContent: 'center',
    paddingRight: tokens.space['2'],
  },
  labelRow: {
    height: MATRIX_ROW_HEIGHT,
    justifyContent: 'center',
    paddingRight: tokens.space['2'],
  },
  labelText: {
    flexShrink: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerCell: {
    height: MATRIX_HEADER_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tokens.radius.xs,
  },
  dayNumText: {
    fontSize: 11,
  },
  dimmed: {
    opacity: 0.4,
  },
  cellSlot: {
    height: MATRIX_ROW_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  square: {
    borderRadius: tokens.radius.xs,
    borderWidth: tokens.border.hairline,
  },
});

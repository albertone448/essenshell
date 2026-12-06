import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { type OnPaceHabit, type OnPaceHabitPeriod } from '@/modules/onpace/types';
import {
  buildMonthDays,
  getDayState,
  isHabitActiveOnDate,
} from '@/modules/onpace/utils/monthUtils';
import { AppText } from '@/shared/ui';

export interface HabitMatrixProps {
  monthStart: string;
  todayIso: string;
  selectedDayIso: string;
  habits: readonly OnPaceHabit[];
  periodsByHabit: ReadonlyMap<string, readonly OnPaceHabitPeriod[]>;
  loggedKeySet: ReadonlySet<string>;
  /** Exact width of the days grid (matches PulseChart gridWidth). */
  gridWidth: number;
  onSelectDay: (isoDate: string) => void;
  onToggleHabit: (habitId: string, isoDate: string) => void;
}

export const MATRIX_ROW_HEIGHT = 32;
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
 * Graph-paper habit matrix (days 1..D) rendered as crisp filled square cells (no checkmarks).
 * Today is highlighted only in the header and with a subtle accent border on unchecked cells
 * (no vertical background band). Future days remain visible in the grid at 0.4 opacity and locked.
 */
export function HabitMatrixGrid({
  monthStart,
  todayIso,
  selectedDayIso,
  habits,
  periodsByHabit,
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
  const squareSize = Math.max(16, Math.min(26, Math.floor(colWidth - 2)));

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
                { width: colWidth },
                Platform.OS === 'web'
                  ? { cursor: isFuture ? 'not-allowed' : 'pointer' }
                  : undefined,
              ]}
            >
              <View
                style={[
                  styles.dayBadge,
                  isToday
                    ? { backgroundColor: colors['brand-subtle'], borderColor: colors.brand }
                    : isSelected
                      ? { borderColor: colors['border-strong'] }
                      : { borderColor: 'transparent' },
                ]}
              >
                <AppText
                  variant={isToday || isSelected ? 'label' : 'caption'}
                  tone={isToday || isSelected ? 'brand' : isFuture ? 'tertiary' : 'secondary'}
                  style={[styles.dayNumText, isFuture ? styles.dimmed : undefined]}
                >
                  {idx + 1}
                </AppText>
              </View>
            </Pressable>
          );
        })}
      </View>

      {/* Habit rows */}
      {habits.map((habit) => {
        const habitPeriods = periodsByHabit.get(habit.id);
        return (
          <View key={habit.id} style={styles.row}>
            {days.map((isoDate, idx) => {
              const isActiveDay = isHabitActiveOnDate(habitPeriods, isoDate);
              if (!isActiveDay) {
                return <View key={isoDate} style={[styles.cellSlot, { width: colWidth }]} />;
              }

              const dayState = getDayState(isoDate, todayIso);
              const isEditable = dayState === 'editable';
              const isFuture = dayState === 'future';
              const isToday = isoDate === todayIso;
              const isChecked = loggedKeySet.has(`${habit.id}:${isoDate}`);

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
                    { width: colWidth },
                    Platform.OS === 'web'
                      ? { cursor: isEditable ? 'pointer' : 'not-allowed' }
                      : undefined,
                  ]}
                >
                  {({ hovered }) => (
                    <View
                      style={[
                        styles.square,
                        {
                          width: squareSize,
                          height: squareSize,
                          backgroundColor: isChecked
                            ? colors.brand
                            : isFuture
                              ? colors['surface-sunken']
                              : hovered && isEditable
                                ? colors['brand-subtle']
                                : colors.surface,
                          borderColor: isChecked
                            ? colors.brand
                            : isFuture
                              ? colors['border-subtle']
                              : isToday
                                ? colors.brand
                                : hovered && isEditable
                                  ? colors.brand
                                  : colors['border-strong'],
                          opacity: isFuture ? 0.4 : 1,
                        },
                      ]}
                    />
                  )}
                </Pressable>
              );
            })}
          </View>
        );
      })}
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
  },
  dayBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 2,
    borderRadius: 3,
    borderWidth: tokens.border.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNumText: {
    fontSize: 11,
    lineHeight: 14,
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
    borderRadius: 3,
    borderWidth: tokens.border.hairline,
  },
});

import { Pressable, StyleSheet, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { DailyReflectionsCard } from '@/modules/onpace/components/DailyReflectionsCard';
import {
  type OnPaceHabit,
  type OnPaceHabitPeriod,
  type OnPaceReflectionEntry,
  type OnPaceReflectionField,
} from '@/modules/onpace/types';
import {
  buildRecentMonthDaysStrip,
  filterHabitsForDate,
  formatDayHeadingEs,
  formatShortWeekdayEs,
  getDayState,
  parseIsoDateParts,
} from '@/modules/onpace/utils/monthUtils';
import { AppText, SurfaceCard } from '@/shared/ui';

export interface TodayMobileViewProps {
  todayIso: string;
  selectedDayIso: string;
  isCurrentMonth: boolean;
  habits: readonly OnPaceHabit[];
  periodsByHabit: ReadonlyMap<string, readonly OnPaceHabitPeriod[]>;
  loggedKeySet: ReadonlySet<string>;
  reflectionFields: readonly OnPaceReflectionField[];
  reflectionEntries: readonly OnPaceReflectionEntry[];
  onSelectDay: (isoDate: string) => void;
  onToggleHabit: (habitId: string, isoDate: string) => void;
  onSaveReflection: (fieldId: string, entryDate: string, content: string) => Promise<void>;
}

/**
 * Mobile default "Hoy" quick-logging view (< 600 px):
 * compact 7-day strip, large 48x48dp filled-square habit rows (no checkmarks), and daily reflections.
 */
export function TodayMobileView({
  todayIso,
  selectedDayIso,
  isCurrentMonth,
  habits,
  periodsByHabit,
  loggedKeySet,
  reflectionFields,
  reflectionEntries,
  onSelectDay,
  onToggleHabit,
  onSaveReflection,
}: TodayMobileViewProps) {
  const { colors } = useTheme();
  const stripDays = isCurrentMonth ? buildRecentMonthDaysStrip(todayIso, 7) : [];
  const dayState = getDayState(selectedDayIso, todayIso);
  const isEditable = dayState === 'editable';
  const dayHabits = filterHabitsForDate(habits, periodsByHabit, selectedDayIso);

  return (
    <View style={styles.container}>
      {isCurrentMonth && stripDays.length > 0 ? (
        <View style={styles.strip}>
          {stripDays.map((iso) => {
            const selected = iso === selectedDayIso;
            const isToday = iso === todayIso;
            const { day } = parseIsoDateParts(iso);
            return (
              <Pressable
                key={iso}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => onSelectDay(iso)}
                style={[
                  styles.stripCell,
                  {
                    backgroundColor: selected ? colors['brand-subtle'] : colors.surface,
                    borderColor: selected
                      ? colors.brand
                      : isToday
                        ? colors['border-strong']
                        : colors['border-subtle'],
                  },
                ]}
              >
                <AppText variant="caption" tone={selected ? 'brand' : 'tertiary'}>
                  {formatShortWeekdayEs(iso)}
                </AppText>
                <AppText variant="body-strong" tone={selected ? 'brand' : 'primary'}>
                  {day}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <SurfaceCard style={styles.habitsCard}>
        <AppText variant="title-3">
          Hábitos · {formatDayHeadingEs(selectedDayIso, todayIso)}
        </AppText>

        {dayHabits.length === 0 ? (
          <AppText variant="body-sm" tone="tertiary">
            No tienes hábitos activos para este día. Agrega o reactiva uno desde el menú ⋯ → Hábitos
            y campos.
          </AppText>
        ) : (
          <View style={styles.habitList}>
            {dayHabits.map((habit) => {
              const checked = loggedKeySet.has(`${habit.id}:${selectedDayIso}`);
              return (
                <Pressable
                  key={habit.id}
                  disabled={!isEditable}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked, disabled: !isEditable }}
                  accessibilityLabel={habit.name}
                  onPress={() => onToggleHabit(habit.id, selectedDayIso)}
                  style={[
                    styles.habitRow,
                    {
                      backgroundColor: checked ? colors['brand-subtle'] : colors.surface,
                      borderColor: checked ? colors.brand : colors['border-subtle'],
                    },
                  ]}
                >
                  <View style={styles.squareHitArea}>
                    <View
                      style={[
                        styles.filledSquare,
                        {
                          backgroundColor: checked ? colors.brand : 'transparent',
                          borderColor: checked ? colors.brand : colors['border-strong'],
                        },
                      ]}
                    />
                  </View>
                  <AppText
                    variant={checked ? 'body-strong' : 'body'}
                    tone={checked ? 'brand' : 'primary'}
                    style={styles.habitName}
                  >
                    {habit.name}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        )}
      </SurfaceCard>

      <DailyReflectionsCard
        selectedDayIso={selectedDayIso}
        todayIso={todayIso}
        fields={reflectionFields}
        entries={reflectionEntries}
        onSave={onSaveReflection}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: tokens.space['4'],
  },
  strip: {
    flexDirection: 'row',
    gap: tokens.space['1'],
  },
  stripCell: {
    flex: 1,
    minHeight: 60,
    borderRadius: tokens.radius.md,
    borderWidth: tokens.border.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space['0.5'],
  },
  habitsCard: {
    gap: tokens.space['3'],
  },
  habitList: {
    gap: tokens.space['2'],
  },
  habitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: tokens.border.hairline,
    borderRadius: tokens.radius.md,
    minHeight: 54,
    paddingRight: tokens.space['3'],
  },
  squareHitArea: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filledSquare: {
    width: 24,
    height: 24,
    borderRadius: tokens.radius.xs,
    borderWidth: 2,
  },
  habitName: {
    flex: 1,
  },
});

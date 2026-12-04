import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { ItemRow } from '@/modules/ontrack/components/ItemRow';
import {
  type OnTrackCalendarSubscription,
  type OnTrackItem,
  type OnTrackType,
} from '@/modules/ontrack/types';
import {
  buildMonthGrid,
  buildWeekDates,
  type CalendarDotColor,
  getItemsForCalendarDate,
  shiftMonth,
} from '@/modules/ontrack/utils/calendarUtils';
import {
  addDaysToIsoDate,
  formatDateHeadingEs,
  formatMonthYearEs,
  formatShortWeekdayEs,
  parseIsoDate,
} from '@/modules/ontrack/utils/dateUtils';
import { AppText, Button, SurfaceCard } from '@/shared/ui';

export interface CalendarViewProps {
  items: readonly OnTrackItem[];
  typesById: ReadonlyMap<string, OnTrackType>;
  subscriptionsById?: ReadonlyMap<string, OnTrackCalendarSubscription>;
  todayIso: string;
  onToggleComplete: (item: OnTrackItem) => void;
  onSelectItem: (item: OnTrackItem) => void;
}

const WEEKDAY_HEADERS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

/**
 * Responsive Calendar view with Mes and Semana (no hourly grid) subviews.
 * Excludes undated tasks and routine tasks; month preview dots reflect only punctual items,
 * while day detail and Semana show punctual items + routine events reusing ItemRow.
 */
export function CalendarView({
  items,
  typesById,
  subscriptionsById,
  todayIso,
  onToggleComplete,
  onSelectItem,
}: CalendarViewProps) {
  const { width } = useWindowDimensions();
  const { colors, colorScheme } = useTheme();

  const initialParsed = parseIsoDate(todayIso);
  const [subview, setSubview] = useState<'month' | 'week'>('month');
  const [viewYear, setViewYear] = useState(initialParsed.year);
  const [viewMonth0, setViewMonth0] = useState(initialParsed.month - 1);
  const [selectedIso, setSelectedIso] = useState(todayIso);

  const isTabletOrDesktop = width >= tokens.breakpoint.medium;
  const isDesktopExpanded = width >= tokens.breakpoint.expanded;

  const monthCells = useMemo(
    () => buildMonthGrid(viewYear, viewMonth0, items, typesById, todayIso),
    [viewYear, viewMonth0, items, typesById, todayIso],
  );

  const weekDates = useMemo(() => buildWeekDates(selectedIso), [selectedIso]);

  const selectedDayItems = useMemo(
    () => getItemsForCalendarDate(items, selectedIso, todayIso),
    [items, selectedIso, todayIso],
  );

  const resolveDotColor = (dot: CalendarDotColor): string => {
    if (dot === 'brand') {
      return colors.brand;
    }
    return tokens.color.category[dot][colorScheme].strong;
  };

  const handleNavigate = (direction: -1 | 0 | 1) => {
    if (direction === 0) {
      const todayParsed = parseIsoDate(todayIso);
      setViewYear(todayParsed.year);
      setViewMonth0(todayParsed.month - 1);
      setSelectedIso(todayIso);
      return;
    }

    if (subview === 'month') {
      const next = shiftMonth(viewYear, viewMonth0, direction);
      setViewYear(next.year);
      setViewMonth0(next.monthIndex0);
    } else {
      const nextDate = addDaysToIsoDate(selectedIso, direction * 7);
      const parsed = parseIsoDate(nextDate);
      setSelectedIso(nextDate);
      setViewYear(parsed.year);
      setViewMonth0(parsed.month - 1);
    }
  };

  const renderSelectedDayPanel = () => (
    <SurfaceCard style={styles.detailPanel}>
      <AppText variant="title-3">{formatDateHeadingEs(selectedIso, todayIso)}</AppText>
      {selectedDayItems.length === 0 ? (
        <AppText variant="body-sm" tone="tertiary">
          Sin tareas ni eventos para este día.
        </AppText>
      ) : (
        <View style={styles.itemList}>
          {selectedDayItems.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              type={item.type_id ? typesById.get(item.type_id) : undefined}
              subscriptionName={
                item.subscription_id
                  ? subscriptionsById?.get(item.subscription_id)?.name
                  : undefined
              }
              todayIso={todayIso}
              isOverdue={
                item.kind === 'task' &&
                item.status === 'pending' &&
                !item.is_daily &&
                Boolean(item.due_date && item.due_date < todayIso)
              }
              onToggleComplete={onToggleComplete}
              onPress={onSelectItem}
            />
          ))}
        </View>
      )}
    </SurfaceCard>
  );

  return (
    <View style={styles.container}>
      {/* Subselector + Navigation bar */}
      <View style={styles.toolbar}>
        <View style={styles.segmentGroup}>
          <Button
            label="Mes"
            variant={subview === 'month' ? 'primary' : 'secondary'}
            onPress={() => setSubview('month')}
          />
          <Button
            label="Semana"
            variant={subview === 'week' ? 'primary' : 'secondary'}
            onPress={() => setSubview('week')}
          />
        </View>

        <View style={styles.navControls}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={subview === 'month' ? 'Mes anterior' : 'Semana anterior'}
            onPress={() => handleNavigate(-1)}
            style={[
              styles.iconNavButton,
              { borderColor: colors['border-subtle'], backgroundColor: colors.surface },
            ]}
          >
            <ChevronLeft size={tokens.icon.size.md} color={colors['text-primary']} />
          </Pressable>

          <Button label="Hoy" variant="secondary" onPress={() => handleNavigate(0)} />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={subview === 'month' ? 'Mes siguiente' : 'Semana siguiente'}
            onPress={() => handleNavigate(1)}
            style={[
              styles.iconNavButton,
              { borderColor: colors['border-subtle'], backgroundColor: colors.surface },
            ]}
          >
            <ChevronRight size={tokens.icon.size.md} color={colors['text-primary']} />
          </Pressable>
        </View>
      </View>

      <AppText variant="title-3">{formatMonthYearEs(viewYear, viewMonth0)}</AppText>

      {subview === 'month' ? (
        <View style={[styles.monthLayout, isTabletOrDesktop ? styles.monthSplit : undefined]}>
          <SurfaceCard style={isTabletOrDesktop ? styles.monthGridSplit : styles.monthGridFull}>
            <View style={styles.weekdayRow}>
              {WEEKDAY_HEADERS.map((label) => (
                <View key={label} style={styles.weekdayCell}>
                  <AppText variant="caption" tone="tertiary">
                    {label}
                  </AppText>
                </View>
              ))}
            </View>

            <View style={styles.cellsGrid}>
              {monthCells.map((cell) => {
                const isSelected = cell.isoDate === selectedIso;
                return (
                  <Pressable
                    key={cell.isoDate}
                    accessibilityRole="button"
                    accessibilityLabel={`${cell.isoDate}, ${cell.itemCount} elementos`}
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => setSelectedIso(cell.isoDate)}
                    style={[
                      styles.dayCell,
                      {
                        borderColor: isSelected
                          ? colors.brand
                          : cell.isToday
                            ? colors['border-strong']
                            : 'transparent',
                        backgroundColor: isSelected
                          ? colors['brand-subtle']
                          : cell.isToday
                            ? colors['surface-sunken']
                            : 'transparent',
                      },
                    ]}
                  >
                    <View style={styles.dayNumberRow}>
                      <AppText
                        variant={cell.isToday || isSelected ? 'label' : 'body-sm'}
                        tone={isSelected ? 'brand' : cell.isCurrentMonth ? 'primary' : 'tertiary'}
                      >
                        {cell.dayNumber}
                      </AppText>
                      {cell.hasOverdue ? (
                        <View style={[styles.overdueDot, { backgroundColor: colors.error }]} />
                      ) : null}
                    </View>

                    <View style={styles.dotsRow}>
                      {cell.dotColors.map((dot, idx) => (
                        <View
                          key={`${cell.isoDate}-dot-${idx}`}
                          style={[styles.typeDot, { backgroundColor: resolveDotColor(dot) }]}
                        />
                      ))}
                      {cell.overflowCount > 0 ? (
                        <AppText variant="caption" tone="tertiary" style={styles.overflowText}>
                          +{cell.overflowCount}
                        </AppText>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </SurfaceCard>

          <View style={isTabletOrDesktop ? styles.sideDetailWrapper : undefined}>
            {renderSelectedDayPanel()}
          </View>
        </View>
      ) : isDesktopExpanded ? (
        /* Desktop Week view: 7 stacked columns */
        <View style={styles.weekColumns}>
          {weekDates.map((isoDate) => {
            const dayItems = getItemsForCalendarDate(items, isoDate, todayIso);
            const isToday = isoDate === todayIso;
            const parsed = parseIsoDate(isoDate);
            return (
              <SurfaceCard
                key={isoDate}
                style={[styles.weekColumn, isToday ? { borderColor: colors.brand } : undefined]}
              >
                <View style={styles.weekColumnHeader}>
                  <AppText variant="caption" tone={isToday ? 'brand' : 'tertiary'}>
                    {formatShortWeekdayEs(isoDate)}
                  </AppText>
                  <AppText variant="title-3" tone={isToday ? 'brand' : 'primary'}>
                    {parsed.day}
                  </AppText>
                </View>

                <View style={styles.itemList}>
                  {dayItems.length === 0 ? (
                    <AppText variant="caption" tone="tertiary">
                      —
                    </AppText>
                  ) : (
                    dayItems.map((item) => (
                      <ItemRow
                        key={item.id}
                        item={item}
                        type={item.type_id ? typesById.get(item.type_id) : undefined}
                        subscriptionName={
                          item.subscription_id
                            ? subscriptionsById?.get(item.subscription_id)?.name
                            : undefined
                        }
                        todayIso={todayIso}
                        isOverdue={
                          item.kind === 'task' &&
                          item.status === 'pending' &&
                          !item.is_daily &&
                          Boolean(item.due_date && item.due_date < todayIso)
                        }
                        onToggleComplete={onToggleComplete}
                        onPress={onSelectItem}
                      />
                    ))
                  )}
                </View>
              </SurfaceCard>
            );
          })}
        </View>
      ) : (
        /* Mobile/Tablet Week view: 7-day strip filtering selected day below */
        <View style={styles.mobileWeekContainer}>
          <View style={styles.weekStrip}>
            {weekDates.map((isoDate) => {
              const isSelected = isoDate === selectedIso;
              const isToday = isoDate === todayIso;
              const count = getItemsForCalendarDate(items, isoDate, todayIso).length;
              const parsed = parseIsoDate(isoDate);
              return (
                <Pressable
                  key={isoDate}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => setSelectedIso(isoDate)}
                  style={[
                    styles.weekStripDay,
                    {
                      borderColor: isSelected
                        ? colors.brand
                        : isToday
                          ? colors['border-strong']
                          : colors['border-subtle'],
                      backgroundColor: isSelected ? colors['brand-subtle'] : colors.surface,
                    },
                  ]}
                >
                  <AppText variant="caption" tone={isSelected ? 'brand' : 'tertiary'}>
                    {formatShortWeekdayEs(isoDate)}
                  </AppText>
                  <AppText variant="body-strong" tone={isSelected ? 'brand' : 'primary'}>
                    {parsed.day}
                  </AppText>
                  {count > 0 ? (
                    <View style={[styles.typeDot, { backgroundColor: colors.brand }]} />
                  ) : (
                    <View style={styles.dotSpacer} />
                  )}
                </Pressable>
              );
            })}
          </View>

          {renderSelectedDayPanel()}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: tokens.space['4'],
  },
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space['3'],
  },
  segmentGroup: {
    flexDirection: 'row',
    gap: tokens.space['2'],
  },
  navControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
  },
  iconNavButton: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    borderRadius: tokens.radius.md,
    borderWidth: tokens.border.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLayout: {
    gap: tokens.space['4'],
  },
  monthSplit: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  monthGridFull: {
    width: '100%',
    gap: tokens.space['2'],
  },
  monthGridSplit: {
    flex: 1.3,
    gap: tokens.space['2'],
  },
  sideDetailWrapper: {
    flex: 1,
  },
  weekdayRow: {
    flexDirection: 'row',
  },
  weekdayCell: {
    width: '14.285%',
    alignItems: 'center',
    paddingVertical: tokens.space['1'],
  },
  cellsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.285%',
    minHeight: 56,
    borderWidth: tokens.border.hairline,
    borderRadius: tokens.radius.sm,
    padding: tokens.space['1'],
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dayNumberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  overdueDot: {
    width: 5,
    height: 5,
    borderRadius: tokens.radius.full,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minHeight: 12,
  },
  typeDot: {
    width: 6,
    height: 6,
    borderRadius: tokens.radius.full,
  },
  dotSpacer: {
    height: 6,
  },
  overflowText: {
    fontSize: 10,
    lineHeight: 12,
  },
  detailPanel: {
    gap: tokens.space['3'],
  },
  itemList: {
    gap: tokens.space['2'],
  },
  weekColumns: {
    flexDirection: 'row',
    gap: tokens.space['2'],
    alignItems: 'stretch',
  },
  weekColumn: {
    flex: 1,
    gap: tokens.space['3'],
    padding: tokens.space['3'],
  },
  weekColumnHeader: {
    alignItems: 'center',
    gap: tokens.space['0.5'],
  },
  mobileWeekContainer: {
    gap: tokens.space['4'],
  },
  weekStrip: {
    flexDirection: 'row',
    gap: tokens.space['1'],
  },
  weekStripDay: {
    flex: 1,
    minHeight: 68,
    borderRadius: tokens.radius.md,
    borderWidth: tokens.border.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space['1'],
    paddingVertical: tokens.space['1'],
  },
});

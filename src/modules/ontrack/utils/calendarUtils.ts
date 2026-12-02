import {
  type OnTrackCategoryColor,
  type OnTrackItem,
  type OnTrackType,
} from '@/modules/ontrack/types';
import {
  addDaysToIsoDate,
  isoDateToUtcMidnight,
  pad2,
  toIsoDateUtc,
} from '@/modules/ontrack/utils/dateUtils';
import { compareDayItems } from '@/modules/ontrack/utils/listUtils';

export type CalendarDotColor = OnTrackCategoryColor | 'brand';

export interface CalendarDayCell {
  isoDate: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  dotColors: CalendarDotColor[];
  overflowCount: number;
  hasOverdue: boolean;
  itemCount: number;
}

/** Returns Monday (0) through Sunday (6) weekday index for a civil ISO date. */
export function getMondayBasedWeekday(isoDate: string): number {
  const jsDay = isoDateToUtcMidnight(isoDate).getUTCDay(); // 0=Sun..6=Sat
  return (jsDay + 6) % 7;
}

/** Returns the 7 civil dates (Mon–Sun) of the week containing anchorIso. */
export function buildWeekDates(anchorIso: string): string[] {
  const offset = getMondayBasedWeekday(anchorIso);
  const mondayIso = addDaysToIsoDate(anchorIso, -offset);
  return Array.from({ length: 7 }, (_, index) => addDaysToIsoDate(mondayIso, index));
}

/** Returns dated items visible on a specific civil date (excludes undated and expired items). */
export function getItemsForCalendarDate(
  items: readonly OnTrackItem[],
  isoDate: string,
  todayIso: string,
): OnTrackItem[] {
  return items
    .filter((item) => {
      if (item.due_date !== isoDate) {
        return false;
      }
      if (item.status === 'expired') {
        return false;
      }
      if (item.status === 'pending' && item.is_daily && item.due_date < todayIso) {
        return false;
      }
      return true;
    })
    .sort(compareDayItems);
}

/**
 * Builds a Monday–Sunday calendar grid for the given year and 0-based month.
 * Each cell includes up to 3 distinct type color dots (+overflowCount) and an overdue flag.
 */
export function buildMonthGrid(
  year: number,
  monthIndex0: number,
  items: readonly OnTrackItem[],
  typesById: ReadonlyMap<string, OnTrackType>,
  todayIso: string,
): CalendarDayCell[] {
  const firstOfMonthIso = `${year}-${pad2(monthIndex0 + 1)}-01`;
  const leadingEmptyDays = getMondayBasedWeekday(firstOfMonthIso);
  const gridStartIso = addDaysToIsoDate(firstOfMonthIso, -leadingEmptyDays);

  const daysInMonth = new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
  const totalSlots = Math.ceil((leadingEmptyDays + daysInMonth) / 7) * 7;

  const itemsByDate = new Map<string, OnTrackItem[]>();
  for (const item of items) {
    if (!item.due_date || item.status === 'expired') {
      continue;
    }
    if (item.status === 'pending' && item.is_daily && item.due_date < todayIso) {
      continue;
    }
    const list = itemsByDate.get(item.due_date);
    if (list) {
      list.push(item);
    } else {
      itemsByDate.set(item.due_date, [item]);
    }
  }

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < totalSlots; i += 1) {
    const isoDate = addDaysToIsoDate(gridStartIso, i);
    const utc = isoDateToUtcMidnight(isoDate);
    const dayItems = itemsByDate.get(isoDate) ?? [];
    const activeItems = dayItems.filter((item) => item.status === 'pending');

    const dotColors: CalendarDotColor[] = [];
    for (const item of activeItems) {
      const color: CalendarDotColor =
        (item.type_id ? typesById.get(item.type_id)?.color : undefined) ?? 'brand';
      if (dotColors.length < 3) {
        dotColors.push(color);
      }
    }

    const overflowCount = Math.max(0, activeItems.length - 3);
    const hasOverdue = activeItems.some(
      (item) => item.kind === 'task' && !item.is_daily && isoDate < todayIso,
    );

    cells.push({
      isoDate,
      dayNumber: utc.getUTCDate(),
      isCurrentMonth: utc.getUTCMonth() === monthIndex0,
      isToday: isoDate === todayIso,
      dotColors,
      overflowCount,
      hasOverdue,
      itemCount: activeItems.length,
    });
  }

  return cells;
}

export function shiftMonth(
  year: number,
  monthIndex0: number,
  deltaMonths: number,
): { year: number; monthIndex0: number } {
  const shifted = new Date(Date.UTC(year, monthIndex0 + deltaMonths, 1));
  return {
    year: shifted.getUTCFullYear(),
    monthIndex0: shifted.getUTCMonth(),
  };
}

export function getMonthKey(year: number, monthIndex0: number): string {
  return toIsoDateUtc(new Date(Date.UTC(year, monthIndex0, 1))).slice(0, 7);
}

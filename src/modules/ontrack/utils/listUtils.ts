import { type OnTrackItem } from '@/modules/ontrack/types';
import { addDaysToIsoDate, normalizeTimeHHMM } from '@/modules/ontrack/utils/dateUtils';

export const UPCOMING_DEFAULT_DAYS = 7;

export const UNTYPED_FILTER_ID = '__untyped__';

/**
 * Filters OnTrack items by one or more Type IDs (plus UNTYPED_FILTER_ID for items with type_id === null).
 * Returns the original array reference when no filters are active.
 */
export function filterItemsByType(
  items: readonly OnTrackItem[],
  selectedTypeIds: readonly string[],
): readonly OnTrackItem[] {
  if (selectedTypeIds.length === 0) {
    return items;
  }
  const selectedSet = new Set(selectedTypeIds);
  const includeUntyped = selectedSet.has(UNTYPED_FILTER_ID);
  return items.filter((item) =>
    item.type_id === null ? includeUntyped : selectedSet.has(item.type_id),
  );
}

export interface UpcomingDayGroup {
  date: string;
  items: OnTrackItem[];
}

export interface ListViewSections {
  overdue: OnTrackItem[];
  today: OnTrackItem[];
  upcomingDays: UpcomingDayGroup[];
  beyondUpcomingCount: number;
  noDate: OnTrackItem[];
  finished: OnTrackItem[];
}

/**
 * Comparator for items within a single day:
 * 1. Items with a fixed due_time come first, in chronological order.
 * 2. All-day items come next, prioritizing 'punctual' over 'routine'.
 * 3. Tie-breaker by title.
 */
export function compareDayItems(a: OnTrackItem, b: OnTrackItem): number {
  const timeA = normalizeTimeHHMM(a.due_time);
  const timeB = normalizeTimeHHMM(b.due_time);

  if (timeA && !timeB) {
    return -1;
  }
  if (!timeA && timeB) {
    return 1;
  }
  if (timeA && timeB && timeA !== timeB) {
    return timeA.localeCompare(timeB);
  }

  if (a.cadence !== b.cadence) {
    return a.cadence === 'punctual' ? -1 : 1;
  }

  return a.title.localeCompare(b.title, 'es');
}

function getFinishedTimestamp(item: OnTrackItem): number {
  const raw = item.completed_at ?? item.omitted_at ?? item.updated_at;
  const parsed = Date.parse(raw);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Compares two dated pending occurrences of the same series to keep the earliest one.
 */
function isEarlierOccurrence(candidate: OnTrackItem, current: OnTrackItem): boolean {
  const dateCmp = (candidate.due_date ?? '').localeCompare(current.due_date ?? '');
  if (dateCmp !== 0) {
    return dateCmp < 0;
  }
  const timeA = normalizeTimeHHMM(candidate.due_time);
  const timeB = normalizeTimeHHMM(current.due_time);
  if (timeA && !timeB) {
    return true;
  }
  if (!timeA && timeB) {
    return false;
  }
  if (timeA && timeB && timeA !== timeB) {
    return timeA.localeCompare(timeB) < 0;
  }
  return candidate.id.localeCompare(current.id) < 0;
}

/**
 * Groups OnTrack items into the 5 hierarchical sections of the Lista view.
 * - Daily pending tasks from previous days are automatically omitted (expired).
 * - Recurring series with due_date >= todayIso are deduplicated so only the single
 *   nearest pending occurrence per series_id appears across Hoy and Próximos.
 */
export function groupItemsForListView(
  items: readonly OnTrackItem[],
  todayIso: string,
  options?: { showAllUpcoming?: boolean; upcomingHorizonDays?: number },
): ListViewSections {
  const horizonDays = options?.upcomingHorizonDays ?? UPCOMING_DEFAULT_DAYS;
  const horizonEndIso = addDaysToIsoDate(todayIso, horizonDays);
  const showAllUpcoming = Boolean(options?.showAllUpcoming);

  const overdue: OnTrackItem[] = [];
  const standaloneCurrentOrFuture: OnTrackItem[] = [];
  const earliestBySeries = new Map<string, OnTrackItem>();
  const noDate: OnTrackItem[] = [];
  const finished: OnTrackItem[] = [];

  for (const item of items) {
    if (item.status === 'expired') {
      continue;
    }

    if (item.status === 'completed' || item.status === 'omitted') {
      finished.push(item);
      continue;
    }

    // Pending items
    if (!item.due_date) {
      if (item.kind === 'task') {
        noDate.push(item);
      }
      continue;
    }

    if (item.due_date < todayIso) {
      // Only non-daily tasks persist as overdue; daily tasks auto-expire and past events are done.
      if (item.kind === 'task' && !item.is_daily) {
        overdue.push(item);
      }
      continue;
    }

    // Daily recurring items only appear on their own day (never in Próximos/beyondUpcoming).
    if (item.is_daily && item.due_date > todayIso) {
      continue;
    }

    // Current or future pending items: keep only the nearest occurrence per series_id
    if (item.series_id) {
      const existing = earliestBySeries.get(item.series_id);
      if (!existing || isEarlierOccurrence(item, existing)) {
        earliestBySeries.set(item.series_id, item);
      }
    } else {
      standaloneCurrentOrFuture.push(item);
    }
  }

  const today: OnTrackItem[] = [];
  const upcomingByDate = new Map<string, OnTrackItem[]>();
  let beyondUpcomingCount = 0;

  const visibleCurrentOrFuture = [
    ...standaloneCurrentOrFuture,
    ...Array.from(earliestBySeries.values()),
  ];

  for (const item of visibleCurrentOrFuture) {
    if (item.due_date === todayIso) {
      today.push(item);
      continue;
    }

    if (item.due_date && (showAllUpcoming || item.due_date <= horizonEndIso)) {
      const bucket = upcomingByDate.get(item.due_date);
      if (bucket) {
        bucket.push(item);
      } else {
        upcomingByDate.set(item.due_date, [item]);
      }
    } else if (item.due_date) {
      beyondUpcomingCount += 1;
    }
  }

  overdue.sort((a, b) => {
    const dateCmp = (a.due_date ?? '').localeCompare(b.due_date ?? '');
    if (dateCmp !== 0) {
      return dateCmp;
    }
    return compareDayItems(a, b);
  });

  today.sort(compareDayItems);

  const upcomingDays: UpcomingDayGroup[] = Array.from(upcomingByDate.entries())
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
    .map(([date, dayItems]) => ({
      date,
      items: [...dayItems].sort(compareDayItems),
    }));

  noDate.sort((a, b) => a.title.localeCompare(b.title, 'es'));

  finished.sort((a, b) => getFinishedTimestamp(b) - getFinishedTimestamp(a));

  return {
    overdue,
    today,
    upcomingDays,
    beyondUpcomingCount,
    noDate,
    finished,
  };
}

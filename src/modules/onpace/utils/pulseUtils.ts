import { type OnPaceHabitLog } from '@/modules/onpace/types';
import { buildMonthDays, toMonthStartIso } from '@/modules/onpace/utils/monthUtils';

export interface PulseDataPoint {
  dayIndex: number; // 0-based
  dayNumber: number; // 1..31
  isoDate: string;
  count: number;
  isFuture: boolean;
}

export interface PulseSeries {
  points: PulseDataPoint[];
  /** Absolute Y-axis ceiling (>= max(visibleHabitsCount, highestLoggedDay, 1)). */
  maxCount: number;
}

/**
 * Builds the daily pulse curve (absolute count 0..N) for a month.
 * Counts ALL logs in the month (including logs from habits archived mid-month)
 * and marks days > todayIso as future so the SVG line stops cleanly at today.
 */
export function buildMonthlyPulseSeries(params: {
  monthStartIso: string;
  todayIso: string;
  logs: readonly OnPaceHabitLog[];
  visibleHabitsCount: number;
}): PulseSeries {
  const days = buildMonthDays(params.monthStartIso);
  const isCurrentMonth = params.monthStartIso === toMonthStartIso(params.todayIso);

  const countByDate = new Map<string, number>();
  for (const log of params.logs) {
    countByDate.set(log.log_date, (countByDate.get(log.log_date) ?? 0) + 1);
  }

  let peak = Math.max(params.visibleHabitsCount, 1);
  const points: PulseDataPoint[] = days.map((isoDate, dayIndex) => {
    const isFuture = isCurrentMonth && isoDate > params.todayIso;
    const count = isFuture ? 0 : (countByDate.get(isoDate) ?? 0);
    if (count > peak) {
      peak = count;
    }
    return {
      dayIndex,
      dayNumber: dayIndex + 1,
      isoDate,
      count,
      isFuture,
    };
  });

  return {
    points,
    maxCount: peak,
  };
}

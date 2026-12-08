import { type OnPaceHabitLog, type OnPaceHabitPeriod } from '@/modules/onpace/types';
import {
  buildMonthDays,
  isHabitActiveOnDate,
  toMonthStartIso,
} from '@/modules/onpace/utils/monthUtils';

export interface PulseDataPoint {
  dayIndex: number; // 0-based
  dayNumber: number; // 1..31
  isoDate: string;
  count: number;
  /** Number of habits active on this day (real daily ceiling). */
  activeHabitsCount: number;
  isFuture: boolean;
}

export interface PulseSeries {
  points: PulseDataPoint[];
  /** Absolute Y-axis ceiling (>= max(visibleHabitsCount, highestLoggedDay, 1)). */
  maxCount: number;
  /** True when the daily active-habit ceiling changes at least once during the month. */
  hasVariableCeiling: boolean;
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
  periodsByHabit?: ReadonlyMap<
    string,
    readonly Pick<OnPaceHabitPeriod, 'started_on' | 'ended_on'>[]
  >;
}): PulseSeries {
  const days = buildMonthDays(params.monthStartIso);
  const isCurrentMonth = params.monthStartIso === toMonthStartIso(params.todayIso);

  const countByDate = new Map<string, number>();
  for (const log of params.logs) {
    countByDate.set(log.log_date, (countByDate.get(log.log_date) ?? 0) + 1);
  }

  const hasPeriods = Boolean(params.periodsByHabit && params.periodsByHabit.size > 0);
  const fallbackCeiling = Math.max(params.visibleHabitsCount, 0);

  let peak = 1;
  let minCeiling: number | null = null;
  let maxCeiling: number | null = null;

  const points: PulseDataPoint[] = days.map((isoDate, dayIndex) => {
    const isFuture = isCurrentMonth && isoDate > params.todayIso;
    const count = isFuture ? 0 : (countByDate.get(isoDate) ?? 0);

    let activeHabitsCount = fallbackCeiling;
    if (hasPeriods && params.periodsByHabit) {
      let activeThatDay = 0;
      for (const periods of params.periodsByHabit.values()) {
        if (isHabitActiveOnDate(periods, isoDate)) {
          activeThatDay += 1;
        }
      }
      activeHabitsCount = activeThatDay;
    }

    if (activeHabitsCount > peak) {
      peak = activeHabitsCount;
    }
    if (count > peak) {
      peak = count;
    }

    if (minCeiling === null || activeHabitsCount < minCeiling) {
      minCeiling = activeHabitsCount;
    }
    if (maxCeiling === null || activeHabitsCount > maxCeiling) {
      maxCeiling = activeHabitsCount;
    }

    return {
      dayIndex,
      dayNumber: dayIndex + 1,
      isoDate,
      count,
      activeHabitsCount,
      isFuture,
    };
  });

  const hasVariableCeiling =
    minCeiling !== null && maxCeiling !== null && minCeiling !== maxCeiling;

  return {
    points,
    maxCount: peak,
    hasVariableCeiling,
  };
}

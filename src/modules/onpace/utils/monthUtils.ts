import {
  type OnPaceHabit,
  type OnPaceHabitLog,
  type OnPaceHabitPeriod,
} from '@/modules/onpace/types';

const MONTHS_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const WEEKDAYS_SHORT_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export type OnPaceDayState = 'editable' | 'future' | 'readonly';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function parseIsoDateParts(iso: string): { year: number; month: number; day: number } {
  const [y, m, d] = iso.split('-').map(Number);
  return { year: y || 2026, month: m || 1, day: d || 1 };
}

/** Normalizes any YYYY-MM-DD civil date to the first day of its month (YYYY-MM-01). */
export function toMonthStartIso(isoDate: string): string {
  const { year, month } = parseIsoDateParts(isoDate);
  return `${year}-${pad2(month)}-01`;
}

/** Returns the number of calendar days (28..31) in the month of monthStartIso. */
export function getDaysInMonth(monthStartIso: string): number {
  const { year, month } = parseIsoDateParts(monthStartIso);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Returns the last civil date (YYYY-MM-DD) of the month of monthStartIso. */
export function toMonthEndIso(monthStartIso: string): string {
  const { year, month } = parseIsoDateParts(monthStartIso);
  const lastDay = getDaysInMonth(monthStartIso);
  return `${year}-${pad2(month)}-${pad2(lastDay)}`;
}

/** Returns all civil dates (YYYY-MM-DD) from day 1 to the last day of the month. */
export function buildMonthDays(monthStartIso: string): string[] {
  const { year, month } = parseIsoDateParts(monthStartIso);
  const count = getDaysInMonth(monthStartIso);
  return Array.from({ length: count }, (_, idx) => `${year}-${pad2(month)}-${pad2(idx + 1)}`);
}

/** Shifts a monthStartIso by deltaMonths (-1 = previous, +1 = next). */
export function shiftMonthStart(monthStartIso: string, deltaMonths: number): string {
  const { year, month } = parseIsoDateParts(monthStartIso);
  const dt = new Date(Date.UTC(year, month - 1 + deltaMonths, 1));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-01`;
}

/** Returns true if navigating to the next month is allowed (capped at today's month). */
export function canNavigateNextMonth(monthStartIso: string, todayIso: string): boolean {
  return monthStartIso < toMonthStartIso(todayIso);
}

/**
 * Classifies a day's interaction state:
 * - 'readonly' for any closed past month
 * - 'future' for days strictly after todayIso within the current (or future) month
 * - 'editable' for days <= todayIso within the current month
 */
export function getDayState(isoDate: string, todayIso: string): OnPaceDayState {
  const currentMonthStart = toMonthStartIso(todayIso);
  const dayMonthStart = toMonthStartIso(isoDate);

  if (dayMonthStart < currentMonthStart) {
    return 'readonly';
  }
  if (isoDate > todayIso) {
    return 'future';
  }
  return 'editable';
}

export function formatMonthTitleEs(monthStartIso: string): string {
  const { year, month } = parseIsoDateParts(monthStartIso);
  const name = MONTHS_ES[month - 1] ?? '';
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${year}`;
}

export function formatShortWeekdayEs(isoDate: string): string {
  const { year, month, day } = parseIsoDateParts(isoDate);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return WEEKDAYS_SHORT_ES[dt.getUTCDay()];
}

export function formatDayHeadingEs(isoDate: string, todayIso: string): string {
  if (isoDate === todayIso) {
    return 'Hoy';
  }
  const { year, month, day } = parseIsoDateParts(isoDate);
  return `${formatShortWeekdayEs(isoDate)} ${day} de ${MONTHS_ES[month - 1]}${
    year !== parseIsoDateParts(todayIso).year ? ` ${year}` : ''
  }`;
}

/**
 * Returns up to 7 recent days within the current month ending at todayIso
 * (for the compact mobile "Hoy" day strip).
 */
export function buildRecentMonthDaysStrip(todayIso: string, maxDays = 7): string[] {
  const { year, month, day } = parseIsoDateParts(todayIso);
  const startDay = Math.max(1, day - maxDays + 1);
  const result: string[] = [];
  for (let d = startDay; d <= day; d += 1) {
    result.push(`${year}-${pad2(month)}-${pad2(d)}`);
  }
  return result;
}

/**
 * Groups habit periods by habit_id for O(1) lookups during matrix and pulse rendering.
 */
export function groupPeriodsByHabit(
  periods: readonly OnPaceHabitPeriod[],
): Map<string, OnPaceHabitPeriod[]> {
  const map = new Map<string, OnPaceHabitPeriod[]>();
  for (const period of periods) {
    const list = map.get(period.habit_id);
    if (list) {
      list.push(period);
    } else {
      map.set(period.habit_id, [period]);
    }
  }
  return map;
}

/**
 * Returns true if a habit has an active half-open period [started_on, ended_on) covering isoDate.
 */
export function isHabitActiveOnDate(
  periods: readonly Pick<OnPaceHabitPeriod, 'started_on' | 'ended_on'>[] | undefined,
  isoDate: string,
): boolean {
  if (!periods || periods.length === 0) {
    return false;
  }
  return periods.some(
    (p) => p.started_on <= isoDate && (p.ended_on === null || isoDate < p.ended_on),
  );
}

/**
 * Counts how many days in [monthStartIso, monthEndIso] a habit was active across all its periods.
 */
export function countHabitActiveDaysInMonth(
  periods: readonly Pick<OnPaceHabitPeriod, 'started_on' | 'ended_on'>[] | undefined,
  monthStartIso: string,
): number {
  if (!periods || periods.length === 0) {
    return 0;
  }
  const days = buildMonthDays(monthStartIso);
  let count = 0;
  for (const day of days) {
    if (isHabitActiveOnDate(periods, day)) {
      count += 1;
    }
  }
  return count;
}

/**
 * Returns true if a habit has at least one active day inside [monthStartIso, monthEndIso].
 */
export function isHabitActiveInMonth(
  periods: readonly Pick<OnPaceHabitPeriod, 'started_on' | 'ended_on'>[] | undefined,
  monthStartIso: string,
): boolean {
  if (!periods || periods.length === 0) {
    return false;
  }
  const monthEndIso = toMonthEndIso(monthStartIso);
  return periods.some(
    (p) => p.started_on <= monthEndIso && (p.ended_on === null || p.ended_on > monthStartIso),
  );
}

/**
 * Filters habits visible in the monthly matrix:
 * A habit appears in a month if and only if it had at least 1 active day during that month
 * OR already has at least 1 historical log in that month.
 * If inactive for the entire month with no logs, it is omitted completely.
 */
export function filterHabitsForMonth(
  allHabits: readonly OnPaceHabit[],
  periodsByHabit: ReadonlyMap<
    string,
    readonly Pick<OnPaceHabitPeriod, 'started_on' | 'ended_on'>[]
  >,
  monthLogs: readonly Pick<OnPaceHabitLog, 'habit_id'>[],
  monthStartIso: string,
): OnPaceHabit[] {
  const loggedHabitIds = new Set(monthLogs.map((l) => l.habit_id));

  return allHabits
    .filter((h) => {
      if (loggedHabitIds.has(h.id)) {
        return true;
      }
      return isHabitActiveInMonth(periodsByHabit.get(h.id), monthStartIso);
    })
    .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, 'es'));
}

/**
 * Filters habits active on a specific date (used by TodayMobileView).
 */
export function filterHabitsForDate(
  allHabits: readonly OnPaceHabit[],
  periodsByHabit: ReadonlyMap<
    string,
    readonly Pick<OnPaceHabitPeriod, 'started_on' | 'ended_on'>[]
  >,
  isoDate: string,
): OnPaceHabit[] {
  return allHabits
    .filter((h) => isHabitActiveOnDate(periodsByHabit.get(h.id), isoDate))
    .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, 'es'));
}

/**
 * Computes the initial horizontal scroll offset for the monthly matrix so today's column
 * starts comfortably visible near the right edge (with 1 trailing column of breathing room)
 * whenever the grid overflows its viewport in the current month.
 * Returns 0 for past/other months or when the full month already fits without scrolling.
 */
export function computeInitialMatrixScrollX(params: {
  monthStartIso: string;
  todayIso: string;
  daysInMonth: number;
  contentWidth: number;
  viewportWidth: number;
}): number {
  const { monthStartIso, todayIso, daysInMonth, contentWidth, viewportWidth } = params;
  if (
    daysInMonth <= 0 ||
    contentWidth <= 0 ||
    viewportWidth <= 0 ||
    contentWidth <= viewportWidth
  ) {
    return 0;
  }

  if (todayIso.slice(0, 7) !== monthStartIso.slice(0, 7)) {
    return 0;
  }

  const todayDay = Number(todayIso.slice(8, 10));
  if (!Number.isFinite(todayDay) || todayDay < 1 || todayDay > daysInMonth) {
    return 0;
  }

  const colWidth = contentWidth / daysInMonth;
  const targetRightEdge = (todayDay + 1) * colWidth;
  const maxScrollX = contentWidth - viewportWidth;
  return Math.max(0, Math.min(maxScrollX, Math.round(targetRightEdge - viewportWidth)));
}

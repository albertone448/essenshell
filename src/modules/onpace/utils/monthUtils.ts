import { type OnPaceHabit } from '@/modules/onpace/types';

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
 * Filters habits visible in the matrix for a given month:
 * - Current month: active habits only (archived_at === null)
 * - Closed past month: all habits active at any point during that month
 *   (started_on <= monthEnd AND (archived_at === null OR archived_at >= monthStart))
 */
export function filterHabitsForMonth(
  allHabits: readonly OnPaceHabit[],
  monthStartIso: string,
  todayIso: string,
): OnPaceHabit[] {
  const isCurrent = monthStartIso === toMonthStartIso(todayIso);
  if (isCurrent) {
    return allHabits
      .filter((h) => h.archived_at === null)
      .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, 'es'));
  }

  const monthEndIso = toMonthEndIso(monthStartIso);
  return allHabits
    .filter((h) => {
      if (h.started_on > monthEndIso) {
        return false;
      }
      if (!h.archived_at) {
        return true;
      }
      const archivedDateIso = h.archived_at.slice(0, 10);
      return archivedDateIso >= monthStartIso;
    })
    .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, 'es'));
}

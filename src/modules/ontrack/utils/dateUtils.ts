/** Pure civil date (YYYY-MM-DD) and local time (HH:mm) utilities. */

const WEEKDAYS_ES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const WEEKDAYS_SHORT_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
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

export function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function parseIsoDate(isoDate: string): { year: number; month: number; day: number } {
  const [y, m, d] = isoDate.split('-').map(Number);
  return { year: y, month: m, day: d };
}

export function toIsoDateUtc(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

export function isoDateToUtcMidnight(isoDate: string): Date {
  const { year, month, day } = parseIsoDate(isoDate);
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const utc = isoDateToUtcMidnight(isoDate);
  utc.setUTCDate(utc.getUTCDate() + days);
  return toIsoDateUtc(utc);
}

/** Signed difference in civil days: positive when targetIso > baseIso. */
export function diffIsoDays(baseIso: string, targetIso: string): number {
  const msPerDay = 86_400_000;
  return Math.round(
    (isoDateToUtcMidnight(targetIso).getTime() - isoDateToUtcMidnight(baseIso).getTime()) /
      msPerDay,
  );
}

/** Returns today's civil date (YYYY-MM-DD) in the given IANA timezone. */
export function getTodayIsoInTimezone(timezone: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone || 'America/Costa_Rica',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/** Normalizes HH:mm or HH:mm:ss into HH:mm. */
export function normalizeTimeHHMM(time: string | null | undefined): string | null {
  if (!time) {
    return null;
  }
  const match = /^(\d{1,2}):(\d{2})/.exec(time.trim());
  if (!match) {
    return null;
  }
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return `${pad2(h)}:${pad2(m)}`;
}

/** Formats HH:mm or HH:mm:ss as 12-hour Spanish time (e.g. "7:00 a. m.", "3:30 p. m."). */
export function formatTime12hEs(time: string | null | undefined): string | null {
  const hhmm = normalizeTimeHHMM(time);
  if (!hhmm) {
    return null;
  }
  const [hoursStr, minutesStr] = hhmm.split(':');
  const hours24 = Number(hoursStr);
  const period = hours24 >= 12 ? 'p. m.' : 'a. m.';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${minutesStr} ${period}`;
}

/** Formats a civil date in Spanish (e.g. "Hoy", "Mañana", "lunes 7 de diciembre"). */
export function formatDateHeadingEs(isoDate: string, todayIso: string): string {
  const diff = diffIsoDays(todayIso, isoDate);
  if (diff === 0) {
    return 'Hoy';
  }
  if (diff === 1) {
    return 'Mañana';
  }
  if (diff === -1) {
    return 'Ayer';
  }
  const utc = isoDateToUtcMidnight(isoDate);
  const weekday = WEEKDAYS_ES[utc.getUTCDay()];
  const day = utc.getUTCDate();
  const month = MONTHS_ES[utc.getUTCMonth()];
  const todayYear = parseIsoDate(todayIso).year;
  const yearSuffix = utc.getUTCFullYear() !== todayYear ? ` de ${utc.getUTCFullYear()}` : '';
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${day} de ${month}${yearSuffix}`;
}

export function formatShortWeekdayEs(isoDate: string): string {
  const utc = isoDateToUtcMidnight(isoDate);
  return WEEKDAYS_SHORT_ES[utc.getUTCDay()];
}

export function formatMonthYearEs(year: number, monthIndex0: number): string {
  const month = MONTHS_ES[monthIndex0] ?? '';
  return `${month.charAt(0).toUpperCase()}${month.slice(1)} ${year}`;
}

/** Formats how long a task has been overdue (e.g. "Vencida ayer", "Hace 3 días"). */
export function formatOverdueLabelEs(dueDate: string, todayIso: string): string {
  const daysLate = diffIsoDays(dueDate, todayIso);
  if (daysLate <= 1) {
    return 'Vencida ayer';
  }
  return `Hace ${daysLate} días`;
}

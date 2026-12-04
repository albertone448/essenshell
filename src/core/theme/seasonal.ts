export type SeasonId = 'default' | 'newyear' | 'costarica' | 'birthday' | 'halloween' | 'christmas';

export interface ResolveSeasonInput {
  now?: Date;
  timezone?: string | null;
  /** ISO date `YYYY-MM-DD` from `profiles.birth_date`; only evaluated when authenticated. */
  birthDate?: string | null;
}

export interface MonthDay {
  month: number; // 1..12
  day: number; // 1..31
}

/**
 * Extracts civil month (1..12) and day (1..31) for `now` in the given IANA timezone,
 * falling back to the local runtime timezone if `timezone` is omitted or invalid.
 */
export function getLocalMonthDay(now: Date = new Date(), timezone?: string | null): MonthDay {
  const tz = timezone?.trim() || undefined;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);

    const month = Number(parts.find((p) => p.type === 'month')?.value);
    const day = Number(parts.find((p) => p.type === 'day')?.value);

    if (Number.isFinite(month) && Number.isFinite(day) && month >= 1 && month <= 12) {
      return { month, day };
    }
  } catch {
    // Invalid IANA timezone string: fall back to device local date below.
  }

  return {
    month: now.getMonth() + 1,
    day: now.getDate(),
  };
}

/** Parses `YYYY-MM-DD` into `{ month, day }`, returning null if invalid. */
export function parseBirthMonthDay(birthDate?: string | null): MonthDay | null {
  if (!birthDate) {
    return null;
  }
  const match = /^\d{4}-(\d{2})-(\d{2})/.exec(birthDate.trim());
  if (!match) {
    return null;
  }
  const month = Number(match[1]);
  const day = Number(match[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  return { month, day };
}

/**
 * Resolves the active seasonal variant based on the user's local civil date:
 * 1. newyear: Jan 1–6
 * 2. costarica: Sep 10–20
 * 3. birthday: month & day equal to profiles.birth_date
 * 4. halloween: Oct 25–31
 * 5. christmas: Dec 1–31
 * 6. default: rest of the year
 */
export function resolveSeason({
  now = new Date(),
  timezone,
  birthDate,
}: ResolveSeasonInput = {}): SeasonId {
  const { month, day } = getLocalMonthDay(now, timezone);

  if (month === 1 && day >= 1 && day <= 6) {
    return 'newyear';
  }

  if (month === 9 && day >= 10 && day <= 20) {
    return 'costarica';
  }

  const birth = parseBirthMonthDay(birthDate);
  if (birth && birth.month === month && birth.day === day) {
    return 'birthday';
  }

  if (month === 10 && day >= 25 && day <= 31) {
    return 'halloween';
  }

  if (month === 12) {
    return 'christmas';
  }

  return 'default';
}

/** Optional discreet greeting shown in the Home header for selected seasons. */
export function getSeasonalHomeGreeting(
  season: SeasonId,
  displayName?: string | null,
): string | null {
  const firstName = displayName?.trim().split(/\s+/)[0];
  switch (season) {
    case 'christmas':
      return 'Felices fiestas';
    case 'birthday':
      return firstName ? `Feliz cumpleaños, ${firstName}` : 'Feliz cumpleaños';
    case 'newyear':
      return 'Feliz Año Nuevo';
    default:
      return null;
  }
}

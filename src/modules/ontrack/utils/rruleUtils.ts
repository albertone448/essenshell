import { Frequency, RRule, type Weekday } from 'rrule';

import { type OnTrackCadence } from '@/modules/ontrack/types';
import { isoDateToUtcMidnight, toIsoDateUtc } from '@/modules/ontrack/utils/dateUtils';

export const MATERIALIZATION_HORIZON_DAYS = 90;

export type RRuleWeekdayCode = 'MO' | 'TU' | 'WE' | 'TH' | 'FR' | 'SA' | 'SU';

export const WEEKDAY_CODES_ORDER: readonly RRuleWeekdayCode[] = [
  'MO',
  'TU',
  'WE',
  'TH',
  'FR',
  'SA',
  'SU',
];

export const WEEKDAY_CHIP_OPTIONS: readonly {
  code: RRuleWeekdayCode;
  shortLabel: string;
  fullLabel: string;
}[] = [
  { code: 'MO', shortLabel: 'L', fullLabel: 'Lunes' },
  { code: 'TU', shortLabel: 'M', fullLabel: 'Martes' },
  { code: 'WE', shortLabel: 'X', fullLabel: 'Miércoles' },
  { code: 'TH', shortLabel: 'J', fullLabel: 'Jueves' },
  { code: 'FR', shortLabel: 'V', fullLabel: 'Viernes' },
  { code: 'SA', shortLabel: 'S', fullLabel: 'Sábado' },
  { code: 'SU', shortLabel: 'D', fullLabel: 'Domingo' },
];

const WEEKDAY_MAP: Record<RRuleWeekdayCode, Weekday> = {
  MO: RRule.MO,
  TU: RRule.TU,
  WE: RRule.WE,
  TH: RRule.TH,
  FR: RRule.FR,
  SA: RRule.SA,
  SU: RRule.SU,
};

const WEEKDAY_INDEX_TO_CODE: Record<number, RRuleWeekdayCode> = {
  0: 'MO',
  1: 'TU',
  2: 'WE',
  3: 'TH',
  4: 'FR',
  5: 'SA',
  6: 'SU',
};

const WEEKDAY_NAMES_ES: Record<number, string> = {
  0: 'lunes',
  1: 'martes',
  2: 'miércoles',
  3: 'jueves',
  4: 'viernes',
  5: 'sábado',
  6: 'domingo',
};

/**
 * Strips any accidental "RRULE:" prefix and trims whitespace so stored rules are canonical.
 */
export function normalizeRRuleString(raw: string | null | undefined): string | null {
  if (!raw) {
    return null;
  }
  const cleaned = raw
    .trim()
    .replace(/^RRULE:/i, '')
    .trim();
  return cleaned.length > 0 ? cleaned : null;
}

/** Returns the RFC 5545 weekday code (MO..SU) for a civil ISO date (YYYY-MM-DD). */
export function getWeekdayCodeFromIsoDate(isoDate: string): RRuleWeekdayCode {
  const jsDay = isoDateToUtcMidnight(isoDate).getUTCDay(); // 0=Sun..6=Sat
  const mondayBased = (jsDay + 6) % 7; // 0=Mon..6=Sun
  return WEEKDAY_INDEX_TO_CODE[mondayBased] ?? 'MO';
}

/** Sorts and deduplicates weekday codes in canonical Monday-to-Sunday order. */
export function sortWeekdayCodes(days: readonly RRuleWeekdayCode[]): RRuleWeekdayCode[] {
  const unique = new Set(days);
  return WEEKDAY_CODES_ORDER.filter((code) => unique.has(code));
}

/** Builds a canonical RFC 5545 weekly rule with BYDAY (e.g. "FREQ=WEEKLY;BYDAY=TU,TH"). */
export function buildWeeklyRRule(days: readonly RRuleWeekdayCode[]): string {
  const sorted = sortWeekdayCodes(days);
  if (sorted.length === 0) {
    return 'FREQ=WEEKLY';
  }
  return `FREQ=WEEKLY;BYDAY=${sorted.join(',')}`;
}

/**
 * Returns true if the rule is a standard interval-1 weekly rule representable by the
 * Semanal preset + L..D chips (with or without BYDAY).
 */
export function isSimpleWeeklyRule(rruleString: string | null | undefined): boolean {
  const normalized = normalizeRRuleString(rruleString);
  if (!normalized) {
    return false;
  }
  try {
    const parsed = RRule.parseString(normalized);
    if (parsed.freq !== Frequency.WEEKLY) {
      return false;
    }
    if ((parsed.interval ?? 1) !== 1) {
      return false;
    }
    if (parsed.count || parsed.until || parsed.bymonth || parsed.bymonthday || parsed.bysetpos) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/** Extracts canonical MO..SU weekday codes from a weekly RRULE's BYDAY clause. */
export function extractWeeklyByDays(rruleString: string | null | undefined): RRuleWeekdayCode[] {
  const normalized = normalizeRRuleString(rruleString);
  if (!normalized) {
    return [];
  }
  try {
    const parsed = RRule.parseString(normalized);
    if (parsed.freq !== Frequency.WEEKLY || !parsed.byweekday) {
      return [];
    }
    const rawList = Array.isArray(parsed.byweekday) ? parsed.byweekday : [parsed.byweekday];
    const codes: RRuleWeekdayCode[] = [];
    for (const wd of rawList) {
      if (typeof wd === 'number') {
        const code = WEEKDAY_INDEX_TO_CODE[wd];
        if (code) codes.push(code);
      } else if (typeof wd === 'string') {
        const upper = wd.toUpperCase() as RRuleWeekdayCode;
        if (WEEKDAY_MAP[upper]) codes.push(upper);
      } else if (typeof wd === 'object' && wd !== null && typeof wd.weekday === 'number') {
        const code = WEEKDAY_INDEX_TO_CODE[wd.weekday];
        if (code) codes.push(code);
      }
    }
    return sortWeekdayCodes(codes);
  } catch {
    return [];
  }
}

/**
 * Parses an RFC 5545 RRULE anchored to a UTC-midnight civil dtstart.
 * Using pure UTC-midnight dates avoids local-timezone / DST off-by-one shifts.
 */
export function parseCivilRRule(rruleString: string, dtstartIso: string): RRule {
  const normalized = normalizeRRuleString(rruleString);
  if (!normalized) {
    throw new Error('Empty RRULE string');
  }
  const options = RRule.parseString(normalized);
  options.dtstart = isoDateToUtcMidnight(dtstartIso);
  return new RRule(options);
}

/**
 * Strictly derives Routine vs. Punctual from recurrence frequency:
 * - DAILY or WEEKLY -> 'routine'
 * - MONTHLY, YEARLY, or no recurrence -> 'punctual'
 */
export function classifyCadence(rruleString: string | null | undefined): OnTrackCadence {
  const normalized = normalizeRRuleString(rruleString);
  if (!normalized) {
    return 'punctual';
  }
  try {
    const parsed = RRule.parseString(normalized);
    if (parsed.freq === Frequency.DAILY || parsed.freq === Frequency.WEEKLY) {
      return 'routine';
    }
    return 'punctual';
  } catch {
    return 'punctual';
  }
}

/** Returns true for daily recurring rules (tasks that auto-expire at end of day). */
export function isDailyRule(rruleString: string | null | undefined): boolean {
  const normalized = normalizeRRuleString(rruleString);
  if (!normalized) {
    return false;
  }
  try {
    const parsed = RRule.parseString(normalized);
    return parsed.freq === Frequency.DAILY;
  } catch {
    return false;
  }
}

/**
 * Expands civil occurrence dates (YYYY-MM-DD) within [fromIso, untilIso] inclusive.
 */
export function expandOccurrences(
  rruleString: string,
  dtstartIso: string,
  fromIso: string,
  untilIso: string,
): string[] {
  const rule = parseCivilRRule(rruleString, dtstartIso);
  const start = isoDateToUtcMidnight(fromIso);
  const end = isoDateToUtcMidnight(untilIso);
  if (end.getTime() < start.getTime()) {
    return [];
  }
  return rule.between(start, end, true).map(toIsoDateUtc);
}

export type RecurrencePreset = 'none' | 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export interface CustomRRuleOptions {
  freq: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
  interval?: number;
  byweekday?: RRuleWeekdayCode[];
  bymonthday?: number;
}

export function buildRRuleFromCustom(options: CustomRRuleOptions): string {
  const parts: string[] = [`FREQ=${options.freq}`];
  if (options.interval && options.interval > 1) {
    parts.push(`INTERVAL=${Math.floor(options.interval)}`);
  }
  if (options.byweekday && options.byweekday.length > 0) {
    const valid = sortWeekdayCodes(options.byweekday.filter((day) => Boolean(WEEKDAY_MAP[day])));
    if (valid.length > 0) {
      parts.push(`BYDAY=${valid.join(',')}`);
    }
  }
  if (typeof options.bymonthday === 'number' && options.bymonthday !== 0) {
    parts.push(`BYMONTHDAY=${options.bymonthday}`);
  }
  return parts.join(';');
}

function joinSpanishList(items: readonly string[]): string {
  if (items.length <= 1) {
    return items[0] ?? '';
  }
  if (items.length === 2) {
    return `${items[0]} y ${items[1]}`;
  }
  return `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`;
}

/** Returns a concise human-readable Spanish description of an RRULE string. */
export function formatRRuleEs(rruleString: string | null | undefined): string {
  const normalized = normalizeRRuleString(rruleString);
  if (!normalized) {
    return 'Sin repetición';
  }

  try {
    const parsed = RRule.parseString(normalized);
    const interval = parsed.interval ?? 1;

    switch (parsed.freq) {
      case Frequency.DAILY:
        return interval === 1 ? 'Todos los días' : `Cada ${interval} días`;

      case Frequency.WEEKLY: {
        const codes = extractWeeklyByDays(normalized);
        const dayNames = codes
          .map((code) => WEEKDAY_NAMES_ES[WEEKDAY_CODES_ORDER.indexOf(code)])
          .filter(Boolean);

        const base = interval === 1 ? 'Cada semana' : `Cada ${interval} semanas`;
        if (dayNames.length === 0) {
          return base;
        }
        const formattedDays = joinSpanishList(dayNames);
        return interval === 1 ? `Cada ${formattedDays}` : `${base} (${formattedDays})`;
      }

      case Frequency.MONTHLY: {
        const monthDays = Array.isArray(parsed.bymonthday)
          ? parsed.bymonthday
          : typeof parsed.bymonthday === 'number'
            ? [parsed.bymonthday]
            : [];
        const hasLastDay = monthDays.includes(-1);

        if (hasLastDay) {
          return interval === 1 ? 'Último día de cada mes' : `Último día cada ${interval} meses`;
        }
        if (interval === 3) {
          return 'Cada 3 meses';
        }
        return interval === 1 ? 'Cada mes' : `Cada ${interval} meses`;
      }

      case Frequency.YEARLY:
        return interval === 1 ? 'Cada año' : `Cada ${interval} años`;

      default:
        return 'Personalizada';
    }
  } catch {
    return 'Personalizada';
  }
}

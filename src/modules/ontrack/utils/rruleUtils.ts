import { Frequency, RRule, type Weekday } from 'rrule';

import { type OnTrackCadence } from '@/modules/ontrack/types';
import { isoDateToUtcMidnight, toIsoDateUtc } from '@/modules/ontrack/utils/dateUtils';

export const MATERIALIZATION_HORIZON_DAYS = 90;

const WEEKDAY_MAP: Record<string, Weekday> = {
  MO: RRule.MO,
  TU: RRule.TU,
  WE: RRule.WE,
  TH: RRule.TH,
  FR: RRule.FR,
  SA: RRule.SA,
  SU: RRule.SU,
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
  byweekday?: ('MO' | 'TU' | 'WE' | 'TH' | 'FR' | 'SA' | 'SU')[];
  bymonthday?: number;
}

export function buildRRuleFromCustom(options: CustomRRuleOptions): string {
  const parts: string[] = [`FREQ=${options.freq}`];
  if (options.interval && options.interval > 1) {
    parts.push(`INTERVAL=${Math.floor(options.interval)}`);
  }
  if (options.byweekday && options.byweekday.length > 0) {
    const valid = options.byweekday.filter((day) => Boolean(WEEKDAY_MAP[day]));
    if (valid.length > 0) {
      parts.push(`BYDAY=${valid.join(',')}`);
    }
  }
  if (typeof options.bymonthday === 'number' && options.bymonthday !== 0) {
    parts.push(`BYMONTHDAY=${options.bymonthday}`);
  }
  return parts.join(';');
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
        const weekdays = Array.isArray(parsed.byweekday)
          ? parsed.byweekday
          : parsed.byweekday
            ? [parsed.byweekday]
            : [];
        const dayNames = weekdays
          .map((wd) => {
            const index = typeof wd === 'number' ? wd : typeof wd === 'string' ? -1 : wd.weekday;
            return WEEKDAY_NAMES_ES[index];
          })
          .filter(Boolean);

        const base = interval === 1 ? 'Cada semana' : `Cada ${interval} semanas`;
        if (dayNames.length === 0) {
          return base;
        }
        return interval === 1 ? `Cada ${dayNames.join(', ')}` : `${base} (${dayNames.join(', ')})`;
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

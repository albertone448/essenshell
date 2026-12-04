import { type OnTrackAlertConfig, type OnTrackAlertUnit } from '@/modules/ontrack/types';
import {
  addDaysToIsoDate,
  formatTime12hEs,
  normalizeTimeHHMM,
  parseIsoDate,
} from '@/modules/ontrack/utils/dateUtils';

export const DEFAULT_ALERT_TIME = '07:00';

export const CUSTOM_ALERT_BOUNDS: Record<OnTrackAlertUnit, { min: number; max: number }> = {
  minutes: { min: 1, max: 59 },
  hours: { min: 1, max: 23 },
  days: { min: 1, max: 99 },
};

/** Clamps a custom alert quantity to the valid integer range for the given unit. */
export function clampCustomAlertValue(value: number, unit: OnTrackAlertUnit): number {
  const { min, max } = CUSTOM_ALERT_BOUNDS[unit];
  const rounded = Math.round(value);
  if (!Number.isFinite(rounded)) {
    return min;
  }
  return Math.min(max, Math.max(min, rounded));
}

/**
 * Appends an alert config only if no active alert already shares the same (unit, value) pair,
 * preventing duplicates across presets and custom alerts.
 */
export function addUniqueAlert(
  alerts: readonly OnTrackAlertConfig[],
  next: OnTrackAlertConfig,
): OnTrackAlertConfig[] {
  const exists = alerts.some((a) => a.unit === next.unit && a.value === next.value);
  if (exists) {
    return [...alerts];
  }
  return [...alerts, next];
}

/**
 * Converts a civil date + local HH:mm in an IANA timezone into an exact UTC Date.
 * Uses Intl.DateTimeFormat without requiring external timezone libraries.
 */
export function zonedDateTimeToUtc(isoDate: string, hhmm: string, timezone: string): Date {
  const { year, month, day } = parseIsoDate(isoDate);
  const normalized = normalizeTimeHHMM(hhmm) ?? DEFAULT_ALERT_TIME;
  const [hour, minute] = normalized.split(':').map(Number);

  // Initial UTC guess treating the local components as UTC, then refine by timezone offset.
  const targetUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const tz = timezone || 'America/Costa_Rica';

  const getOffsetMs = (instant: Date): number => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(instant);

    const y = Number(parts.find((p) => p.type === 'year')?.value);
    const mo = Number(parts.find((p) => p.type === 'month')?.value);
    const d = Number(parts.find((p) => p.type === 'day')?.value);
    const h = Number(parts.find((p) => p.type === 'hour')?.value);
    const mi = Number(parts.find((p) => p.type === 'minute')?.value);
    const s = Number(parts.find((p) => p.type === 'second')?.value);

    const asUtcMs = Date.UTC(y, mo - 1, d, h, mi, s, 0);
    return asUtcMs - instant.getTime();
  };

  // Two-pass adjustment handles DST transitions cleanly.
  const firstGuess = new Date(targetUtcMs - getOffsetMs(new Date(targetUtcMs)));
  const finalMs = targetUtcMs - getOffsetMs(firstGuess);
  return new Date(finalMs);
}

/**
 * Computes the exact UTC fire_at timestamp for a relative alert on a dated item.
 * - Day-based offsets (including "same day" = 0 days) fire at alert.at_time ?? defaultAlertTime.
 * - Hour/minute offsets subtract directly from the item's due_time (or defaultAlertTime if untimed).
 */
export function computeAlertFireAt(params: {
  dueDate: string;
  dueTime: string | null;
  alert: OnTrackAlertConfig;
  timezone: string;
  defaultAlertTime?: string | null;
}): Date {
  const defaultTime = normalizeTimeHHMM(params.defaultAlertTime) ?? DEFAULT_ALERT_TIME;

  if (params.alert.unit === 'days') {
    const targetDate = addDaysToIsoDate(params.dueDate, -params.alert.value);
    const fireTime = normalizeTimeHHMM(params.alert.at_time) ?? defaultTime;
    return zonedDateTimeToUtc(targetDate, fireTime, params.timezone);
  }

  const anchorTime = normalizeTimeHHMM(params.dueTime) ?? defaultTime;
  const anchorUtc = zonedDateTimeToUtc(params.dueDate, anchorTime, params.timezone);
  const deltaMs =
    params.alert.unit === 'hours' ? params.alert.value * 3_600_000 : params.alert.value * 60_000;

  return new Date(anchorUtc.getTime() - deltaMs);
}

/**
 * Filters and normalizes relative alerts against the item's due_time:
 * - Hour/minute alerts require a fixed due_time and are excluded when due_time is null.
 * - Day-based alerts preserve optional per-alert at_time overrides (normalized to HH:mm or null).
 */
export function sanitizeAlertsForDueTime(
  alerts: readonly OnTrackAlertConfig[],
  dueTime: string | null | undefined,
): OnTrackAlertConfig[] {
  const hasFixedTime = Boolean(normalizeTimeHHMM(dueTime));
  return alerts
    .filter((alert) => alert.unit === 'days' || hasFixedTime)
    .map((alert) => ({
      unit: alert.unit,
      value: alert.value,
      at_time: alert.unit === 'days' ? normalizeTimeHHMM(alert.at_time) : null,
    }));
}

/** Formats an alert config in natural Spanish for chips and detail sheets. */
export function formatAlertConfigEs(
  alert: OnTrackAlertConfig,
  defaultAlertTime?: string | null,
): string {
  if (alert.unit === 'days') {
    const timeLabel = formatTime12hEs(alert.at_time ?? defaultAlertTime ?? DEFAULT_ALERT_TIME);
    const timeSuffix = timeLabel ? ` · ${timeLabel}` : '';
    if (alert.value === 0) {
      return `El mismo día${timeSuffix}`;
    }
    if (alert.value === 1) {
      return `1 día antes${timeSuffix}`;
    }
    return `${alert.value} días antes${timeSuffix}`;
  }

  if (alert.unit === 'hours') {
    return alert.value === 1 ? '1 hora antes' : `${alert.value} horas antes`;
  }

  if (alert.value === 0) {
    return 'A la hora del elemento';
  }
  return alert.value === 1 ? '1 min antes' : `${alert.value} min antes`;
}

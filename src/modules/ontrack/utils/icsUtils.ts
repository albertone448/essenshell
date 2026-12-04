import { RRule } from 'rrule';

import { addDaysToIsoDate, normalizeTimeHHMM, pad2 } from '@/modules/ontrack/utils/dateUtils';

export interface ParsedIcsEvent {
  externalUid: string;
  title: string;
  notes: string | null;
  dueDate: string; // YYYY-MM-DD
  dueTime: string | null; // HH:mm or null for all-day
  cancelled: boolean;
}

export interface ExistingSyncedItem {
  id: string;
  external_uid: string | null;
  title: string;
  notes: string | null;
  due_date: string | null;
  due_time: string | null;
  type_id: string | null;
}

export interface ReconciliationPlan {
  toInsert: ParsedIcsEvent[];
  toUpdate: { existingId: string; event: ParsedIcsEvent }[];
  toDeleteIds: string[];
  unchangedCount: number;
}

const MAX_NOTES_LENGTH = 2000;
const MAX_TITLE_LENGTH = 200;

/**
 * Normalizes `webcal://` -> `https://`, validates HTTPS scheme, and blocks localhost/private IPs (SSRF guard).
 */
export function normalizeAndValidateFeedUrl(
  rawUrl: string,
): { url: string; error: null } | { url: null; error: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { url: null, error: 'Ingresa el enlace del calendario (.ics o webcal://).' };
  }

  const normalized = trimmed.replace(/^webcal:\/\//i, 'https://');

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return { url: null, error: 'El enlace no tiene un formato de URL válido.' };
  }

  if (parsed.protocol !== 'https:') {
    return { url: null, error: 'Solo se permiten enlaces públicos con https:// o webcal://.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  ) {
    return { url: null, error: 'No se permiten direcciones locales o privadas.' };
  }

  return { url: parsed.toString(), error: null };
}

/** Unfolds RFC 5545 §3.1 folded lines (CRLF/LF followed by a single space or horizontal tab). */
export function unfoldIcsLines(raw: string): string[] {
  const unfolded = raw.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '');
  return unfolded.split(/\r\n|\n|\r/);
}

/** Unescapes RFC 5545 TEXT escape sequences (\n, \N, \,, \;, \\). */
export function unescapeIcsText(value: string): string {
  return value
    .replace(/\\[nN]/g, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

function formatUtcInstantInTimezone(
  instant: Date,
  timezone: string,
): { dueDate: string; dueTime: string } {
  const tz = timezone || 'America/Costa_Rica';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';

  return {
    dueDate: `${year}-${month}-${day}`,
    dueTime: `${hour}:${minute}`,
  };
}

function zonedComponentsToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timezone: string,
): Date {
  const targetUtcMs = Date.UTC(year, month - 1, day, hour, minute, second, 0);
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

    return Date.UTC(y, mo - 1, d, h, mi, s, 0) - instant.getTime();
  };

  const firstGuess = new Date(targetUtcMs - getOffsetMs(new Date(targetUtcMs)));
  return new Date(targetUtcMs - getOffsetMs(firstGuess));
}

function parseDtStart(
  rawValue: string,
  params: Record<string, string>,
  userTimezone: string,
): { dueDate: string; dueTime: string | null } | null {
  const val = rawValue.trim();

  // All-day date: YYYYMMDD or VALUE=DATE
  const dateOnlyMatch = /^(\d{4})(\d{2})(\d{2})$/.exec(val);
  if (dateOnlyMatch || params.VALUE?.toUpperCase() === 'DATE') {
    const m = /^(\d{4})(\d{2})(\d{2})/.exec(val);
    if (!m) return null;
    return { dueDate: `${m[1]}-${m[2]}-${m[3]}`, dueTime: null };
  }

  // Date-time: YYYYMMDDTHHMMSS[Z]
  const dtMatch = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/i.exec(val);
  if (!dtMatch) {
    return null;
  }

  const year = Number(dtMatch[1]);
  const month = Number(dtMatch[2]);
  const day = Number(dtMatch[3]);
  const hour = Number(dtMatch[4]);
  const minute = Number(dtMatch[5]);
  const second = Number(dtMatch[6]);
  const isUtc = Boolean(dtMatch[7]);

  if (isUtc) {
    const utcInstant = new Date(Date.UTC(year, month - 1, day, hour, minute, second, 0));
    return formatUtcInstantInTimezone(utcInstant, userTimezone);
  }

  const sourceTz = params.TZID?.replace(/^"|"$/g, '').trim();
  if (sourceTz && sourceTz !== userTimezone) {
    try {
      // Validate source IANA timezone and convert to user timezone
      new Intl.DateTimeFormat('en-US', { timeZone: sourceTz });
      const utcInstant = zonedComponentsToUtc(year, month, day, hour, minute, second, sourceTz);
      return formatUtcInstantInTimezone(utcInstant, userTimezone);
    } catch {
      // Unknown/Windows TZID fallback: treat as user local time
    }
  }

  return {
    dueDate: `${year}-${pad2(month)}-${pad2(day)}`,
    dueTime: `${pad2(hour)}:${pad2(minute)}`,
  };
}

/**
 * Parses VEVENT blocks from an RFC 5545 ICS document into normalized OnTrack events
 * within the user's timezone, expanding optional RRULEs inside [windowStartIso, windowEndIso].
 */
export function parseIcsEvents(
  rawIcs: string,
  userTimezone: string,
  windowStartIso: string,
  windowEndIso: string,
): ParsedIcsEvent[] {
  const lines = unfoldIcsLines(rawIcs);
  const events: ParsedIcsEvent[] = [];

  let inEvent = false;
  let inAlarm = false;
  let uid = '';
  let summary = '';
  let description = '';
  let location = '';
  let url = '';
  let status = '';
  let dtstartVal = '';
  let dtstartParams: Record<string, string> = {};
  let rruleStr = '';

  const resetEvent = () => {
    inAlarm = false;
    uid = '';
    summary = '';
    description = '';
    location = '';
    url = '';
    status = '';
    dtstartVal = '';
    dtstartParams = {};
    rruleStr = '';
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const upper = trimmed.toUpperCase();
    if (upper === 'BEGIN:VEVENT') {
      inEvent = true;
      resetEvent();
      continue;
    }

    if (upper === 'BEGIN:VALARM') {
      inAlarm = true;
      continue;
    }

    if (upper === 'END:VALARM') {
      inAlarm = false;
      continue;
    }

    if (upper === 'END:VEVENT') {
      if (inEvent && uid && dtstartVal) {
        const parsedDt = parseDtStart(dtstartVal, dtstartParams, userTimezone);
        if (parsedDt) {
          const cleanTitle = (unescapeIcsText(summary) || 'Evento sin título').slice(
            0,
            MAX_TITLE_LENGTH,
          );
          const noteParts: string[] = [];
          const cleanLoc = unescapeIcsText(location);
          const cleanDesc = unescapeIcsText(description);
          const cleanUrl = url.trim();
          if (cleanLoc) noteParts.push(`Ubicación: ${cleanLoc}`);
          if (cleanDesc) noteParts.push(cleanDesc);
          if (cleanUrl && !cleanDesc.includes(cleanUrl)) noteParts.push(cleanUrl);
          const cleanNotes =
            noteParts.length > 0 ? noteParts.join('\n\n').slice(0, MAX_NOTES_LENGTH) : null;
          const cancelled = status.toUpperCase() === 'CANCELLED';

          if (rruleStr && !cancelled) {
            try {
              const [y, m, d] = parsedDt.dueDate.split('-').map(Number);
              const dtstartUtc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0, 0));
              const [wy1, wm1, wd1] = windowStartIso.split('-').map(Number);
              const [wy2, wm2, wd2] = windowEndIso.split('-').map(Number);
              const winStart = new Date(Date.UTC(wy1, wm1 - 1, wd1, 0, 0, 0, 0));
              const winEnd = new Date(Date.UTC(wy2, wm2 - 1, wd2, 23, 59, 59, 999));

              const options = RRule.parseString(rruleStr.replace(/^RRULE:/i, ''));
              const rule = new RRule({ ...options, dtstart: dtstartUtc });
              const occurrences = rule.between(winStart, winEnd, true);

              for (const occ of occurrences) {
                const occIso = `${occ.getUTCFullYear()}-${pad2(occ.getUTCMonth() + 1)}-${pad2(occ.getUTCDate())}`;
                events.push({
                  externalUid: `${uid}_${occIso}`,
                  title: cleanTitle,
                  notes: cleanNotes,
                  dueDate: occIso,
                  dueTime: parsedDt.dueTime,
                  cancelled: false,
                });
              }
            } catch {
              // If RRULE fails to parse, fall back to single occurrence
              events.push({
                externalUid: uid,
                title: cleanTitle,
                notes: cleanNotes,
                dueDate: parsedDt.dueDate,
                dueTime: parsedDt.dueTime,
                cancelled,
              });
            }
          } else {
            events.push({
              externalUid: uid,
              title: cleanTitle,
              notes: cleanNotes,
              dueDate: parsedDt.dueDate,
              dueTime: parsedDt.dueTime,
              cancelled,
            });
          }
        }
      }
      inEvent = false;
      continue;
    }

    if (!inEvent || inAlarm) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;

    const left = line.slice(0, colonIdx);
    const value = line.slice(colonIdx + 1);
    const [rawName, ...paramParts] = left.split(';');
    const propName = rawName.trim().toUpperCase();

    const params: Record<string, string> = {};
    for (const part of paramParts) {
      const eqIdx = part.indexOf('=');
      if (eqIdx !== -1) {
        params[part.slice(0, eqIdx).trim().toUpperCase()] = part.slice(eqIdx + 1).trim();
      }
    }

    switch (propName) {
      case 'UID':
        uid = value.trim();
        break;
      case 'SUMMARY':
        summary = value;
        break;
      case 'DESCRIPTION':
        description = value;
        break;
      case 'LOCATION':
        location = value;
        break;
      case 'URL':
        url = value.trim();
        break;
      case 'STATUS':
        status = value.trim();
        break;
      case 'DTSTART':
        dtstartVal = value.trim();
        dtstartParams = params;
        break;
      case 'RRULE':
        rruleStr = value.trim();
        break;
      default:
        break;
    }
  }

  return events;
}

/**
 * Pure reconciliation planner for a subscription inside [todayIso, todayIso + horizonDays].
 * Never touches past events (due_date < todayIso).
 */
export function planSubscriptionReconciliation(params: {
  parsedEvents: readonly ParsedIcsEvent[];
  existingItems: readonly ExistingSyncedItem[];
  subscriptionTypeId: string | null;
  todayIso: string;
  horizonDays?: number;
}): ReconciliationPlan {
  const { parsedEvents, existingItems, subscriptionTypeId, todayIso, horizonDays = 90 } = params;
  const horizonEndIso = addDaysToIsoDate(todayIso, horizonDays);

  // Deduplicate incoming active events inside [todayIso, horizonEndIso] by externalUid
  const incomingByUid = new Map<string, ParsedIcsEvent>();
  for (const ev of parsedEvents) {
    if (ev.cancelled) {
      incomingByUid.delete(ev.externalUid);
      continue;
    }
    if (ev.dueDate >= todayIso && ev.dueDate <= horizonEndIso) {
      incomingByUid.set(ev.externalUid, ev);
    }
  }

  // Only inspect existing rows with due_date >= todayIso (preserve past history untouched)
  const existingFutureByUid = new Map<string, ExistingSyncedItem>();
  for (const row of existingItems) {
    if (!row.due_date || row.due_date < todayIso || !row.external_uid) {
      continue;
    }
    existingFutureByUid.set(row.external_uid, row);
  }

  const toInsert: ParsedIcsEvent[] = [];
  const toUpdate: { existingId: string; event: ParsedIcsEvent }[] = [];
  const toDeleteIds: string[] = [];
  let unchangedCount = 0;

  for (const [uid, ev] of incomingByUid.entries()) {
    const existing = existingFutureByUid.get(uid);
    if (!existing) {
      toInsert.push(ev);
      continue;
    }

    const existingTime = normalizeTimeHHMM(existing.due_time);
    const incomingTime = normalizeTimeHHMM(ev.dueTime);
    const changed =
      existing.due_date !== ev.dueDate ||
      existingTime !== incomingTime ||
      existing.title !== ev.title ||
      (existing.notes ?? null) !== (ev.notes ?? null) ||
      (existing.type_id ?? null) !== (subscriptionTypeId ?? null);

    if (changed) {
      toUpdate.push({ existingId: existing.id, event: ev });
    } else {
      unchangedCount += 1;
    }
  }

  for (const [uid, existing] of existingFutureByUid.entries()) {
    if (!incomingByUid.has(uid)) {
      toDeleteIds.push(existing.id);
    }
  }

  return { toInsert, toUpdate, toDeleteIds, unchangedCount };
}

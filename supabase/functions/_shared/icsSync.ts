import { type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import rrulePkg from 'npm:rrule@2.8.1';

const { RRule } = rrulePkg;

const HORIZON_DAYS = 90;
const FETCH_TIMEOUT_MS = 10_000;
const MAX_ICS_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_NOTES_LENGTH = 2000;
const MAX_TITLE_LENGTH = 200;

export interface SubscriptionAlertConfig {
  unit: 'minutes' | 'hours' | 'days';
  value: number;
  at_time?: string | null;
}

export interface SubscriptionRow {
  id: string;
  user_id: string;
  name: string;
  feed_url: string;
  type_id: string | null;
  default_alerts: SubscriptionAlertConfig[];
  enabled: boolean;
}

export interface ParsedIcsEvent {
  externalUid: string;
  title: string;
  notes: string | null;
  dueDate: string;
  dueTime: string | null;
  cancelled: boolean;
}

export interface SyncSubscriptionResult {
  ok: boolean;
  created: number;
  updated: number;
  deleted: number;
  totalUpcoming: number;
  error?: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

function normalizeHHMM(time: string | null | undefined): string | null {
  if (!time) return null;
  const m = /^(\d{1,2}):(\d{2})/.exec(time.trim());
  if (!m) return null;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

function getTodayInTimezone(timezone: string, now = new Date()): string {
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

function zonedDateTimeToUtc(isoDate: string, hhmm: string, timezone: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  const [hour, minute] = hhmm.split(':').map(Number);
  const targetUtcMs = Date.UTC(y, m - 1, d, hour, minute, 0, 0);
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

    const py = Number(parts.find((p) => p.type === 'year')?.value);
    const pmo = Number(parts.find((p) => p.type === 'month')?.value);
    const pd = Number(parts.find((p) => p.type === 'day')?.value);
    const ph = Number(parts.find((p) => p.type === 'hour')?.value);
    const pmi = Number(parts.find((p) => p.type === 'minute')?.value);
    const ps = Number(parts.find((p) => p.type === 'second')?.value);

    return Date.UTC(py, pmo - 1, pd, ph, pmi, ps, 0) - instant.getTime();
  };

  const firstGuess = new Date(targetUtcMs - getOffsetMs(new Date(targetUtcMs)));
  return new Date(targetUtcMs - getOffsetMs(firstGuess));
}

function computeAlertFireAt(
  dueDate: string,
  dueTime: string | null,
  alert: SubscriptionAlertConfig,
  timezone: string,
  defaultAlertTime: string,
): Date {
  if (alert.unit === 'days') {
    const targetDate = addDaysIso(dueDate, -alert.value);
    const fireTime = normalizeHHMM(alert.at_time) ?? defaultAlertTime;
    return zonedDateTimeToUtc(targetDate, fireTime, timezone);
  }
  const anchorTime = normalizeHHMM(dueTime) ?? defaultAlertTime;
  const anchorUtc = zonedDateTimeToUtc(dueDate, anchorTime, timezone);
  const deltaMs = alert.unit === 'hours' ? alert.value * 3_600_000 : alert.value * 60_000;
  return new Date(anchorUtc.getTime() - deltaMs);
}

function sanitizeAlertsForDueTime(
  alerts: readonly SubscriptionAlertConfig[],
  dueTime: string | null,
): SubscriptionAlertConfig[] {
  const hasFixedTime = Boolean(normalizeHHMM(dueTime));
  return alerts
    .filter((a) => a.unit === 'days' || hasFixedTime)
    .map((a) => ({
      unit: a.unit,
      value: a.value,
      at_time: a.unit === 'days' ? normalizeHHMM(a.at_time) : null,
    }));
}

export function normalizeAndValidateFeedUrl(
  rawUrl: string,
): { url: string; error: null } | { url: null; error: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { url: null, error: 'El enlace del calendario está vacío.' };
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

function unfoldIcsLines(raw: string): string[] {
  return raw
    .replace(/\r\n[ \t]/g, '')
    .replace(/\n[ \t]/g, '')
    .split(/\r\n|\n|\r/);
}

function unescapeIcsText(value: string): string {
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
  return { dueDate: `${year}-${month}-${day}`, dueTime: `${hour}:${minute}` };
}

function parseDtStart(
  rawValue: string,
  params: Record<string, string>,
  userTimezone: string,
): { dueDate: string; dueTime: string | null } | null {
  const val = rawValue.trim();
  const dateOnlyMatch = /^(\d{4})(\d{2})(\d{2})$/.exec(val);
  if (dateOnlyMatch || params.VALUE?.toUpperCase() === 'DATE') {
    const m = /^(\d{4})(\d{2})(\d{2})/.exec(val);
    if (!m) return null;
    return { dueDate: `${m[1]}-${m[2]}-${m[3]}`, dueTime: null };
  }

  const dtMatch = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/i.exec(val);
  if (!dtMatch) return null;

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
      new Intl.DateTimeFormat('en-US', { timeZone: sourceTz });
      const iso = `${year}-${pad2(month)}-${pad2(day)}`;
      const utcInstant = zonedDateTimeToUtc(iso, `${pad2(hour)}:${pad2(minute)}`, sourceTz);
      return formatUtcInstantInTimezone(utcInstant, userTimezone);
    } catch {
      // Fallback to user local time
    }
  }

  return {
    dueDate: `${year}-${pad2(month)}-${pad2(day)}`,
    dueTime: `${pad2(hour)}:${pad2(minute)}`,
  };
}

function parseIcsEvents(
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

async function fetchIcsText(
  url: string,
): Promise<{ text: string; error: null } | { text: null; error: string }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Essenshell-OnTrack/1.0',
        Accept: 'text/calendar, text/plain',
      },
    });

    if (!response.ok) {
      return { text: null, error: `El servidor respondió con HTTP ${response.status}.` };
    }

    const contentLength = Number(response.headers.get('content-length') ?? '0');
    if (contentLength > MAX_ICS_BYTES) {
      return { text: null, error: 'El archivo .ics supera el límite máximo permitido (2 MB).' };
    }

    const reader = response.body?.getReader();
    if (!reader) {
      const fallbackText = await response.text();
      if (fallbackText.length > MAX_ICS_BYTES) {
        return { text: null, error: 'El archivo .ics supera el límite máximo permitido (2 MB).' };
      }
      return { text: fallbackText, error: null };
    }

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > MAX_ICS_BYTES) {
          await reader.cancel();
          return { text: null, error: 'El archivo .ics supera el límite máximo permitido (2 MB).' };
        }
        chunks.push(value);
      }
    }

    const merged = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const text = new TextDecoder('utf-8').decode(merged);
    if (!text.includes('BEGIN:VCALENDAR')) {
      return { text: null, error: 'El enlace no devolvió un calendario .ics válido.' };
    }

    return { text, error: null };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { text: null, error: 'Tiempo de espera agotado al descargar el calendario (10 s).' };
    }
    return { text: null, error: 'No pudimos conectar con el enlace del calendario.' };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Downloads, parses, and reconciles a single calendar subscription in Postgres within [todayIso, todayIso + 90d].
 * Preserves past events (due_date < todayIso) untouched and updates subscription sync metadata.
 */
export async function syncSubscriptionInDb(params: {
  admin: SupabaseClient;
  subscription: SubscriptionRow;
  timezone: string;
  defaultAlertTime: string;
}): Promise<SyncSubscriptionResult> {
  const { admin, subscription, timezone, defaultAlertTime } = params;
  const now = new Date();
  const nowIso = now.toISOString();
  const todayIso = getTodayInTimezone(timezone, now);
  const horizonEndIso = addDaysIso(todayIso, HORIZON_DAYS);

  const recordFailure = async (message: string): Promise<SyncSubscriptionResult> => {
    await admin
      .from('ontrack_calendar_subscriptions')
      .update({
        last_synced_at: nowIso,
        last_sync_status: 'error',
        last_sync_error: message.slice(0, 400),
      })
      .eq('id', subscription.id);
    return { ok: false, created: 0, updated: 0, deleted: 0, totalUpcoming: 0, error: message };
  };

  const validated = normalizeAndValidateFeedUrl(subscription.feed_url);
  if (validated.error || !validated.url) {
    return recordFailure(validated.error ?? 'URL de calendario inválida.');
  }

  const fetched = await fetchIcsText(validated.url);
  if (fetched.error || !fetched.text) {
    return recordFailure(fetched.error ?? 'No pudimos descargar el calendario.');
  }

  const parsedEvents = parseIcsEvents(fetched.text, timezone, todayIso, horizonEndIso);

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

  const { data: existingRows, error: existingErr } = await admin
    .from('ontrack_items')
    .select('id, external_uid, title, notes, due_date, due_time, type_id, alerts_config')
    .eq('user_id', subscription.user_id)
    .eq('subscription_id', subscription.id)
    .gte('due_date', todayIso);

  if (existingErr) {
    return recordFailure('Error interno consultando eventos existentes.');
  }

  const existingByUid = new Map<
    string,
    {
      id: string;
      external_uid: string;
      title: string;
      notes: string | null;
      due_date: string;
      due_time: string | null;
      type_id: string | null;
      alerts_config: SubscriptionAlertConfig[];
    }
  >();
  for (const row of existingRows ?? []) {
    if (row.external_uid) {
      existingByUid.set(row.external_uid as string, {
        id: row.id as string,
        external_uid: row.external_uid as string,
        title: row.title as string,
        notes: (row.notes as string | null) ?? null,
        due_date: row.due_date as string,
        due_time: (row.due_time as string | null) ?? null,
        type_id: (row.type_id as string | null) ?? null,
        alerts_config: Array.isArray(row.alerts_config)
          ? (row.alerts_config as SubscriptionAlertConfig[])
          : [],
      });
    }
  }

  const baseAlerts = Array.isArray(subscription.default_alerts) ? subscription.default_alerts : [];
  let created = 0;
  let updated = 0;
  let deleted = 0;

  // Insert or update incoming events
  for (const [uid, ev] of incomingByUid.entries()) {
    const existing = existingByUid.get(uid);
    const sanitizedAlerts = sanitizeAlertsForDueTime(baseAlerts, ev.dueTime);

    const buildFutureAlerts = (itemId: string) =>
      sanitizedAlerts
        .map((alert) => {
          const fireAt = computeAlertFireAt(
            ev.dueDate,
            ev.dueTime,
            alert,
            timezone,
            defaultAlertTime,
          );
          if (fireAt.getTime() <= now.getTime()) {
            return null;
          }
          return {
            user_id: subscription.user_id,
            item_id: itemId,
            offset_unit: alert.unit,
            offset_value: alert.value,
            at_time: alert.unit === 'days' && alert.at_time ? `${alert.at_time}:00` : null,
            fire_at: fireAt.toISOString(),
            status: 'pending',
          };
        })
        .filter((row): row is NonNullable<typeof row> => row !== null);

    if (!existing) {
      const { data: inserted, error: insertErr } = await admin
        .from('ontrack_items')
        .insert({
          user_id: subscription.user_id,
          series_id: null,
          occurrence_date: null,
          subscription_id: subscription.id,
          external_uid: ev.externalUid,
          kind: 'event',
          title: ev.title,
          notes: ev.notes,
          type_id: subscription.type_id,
          due_date: ev.dueDate,
          due_time: ev.dueTime ? `${ev.dueTime}:00` : null,
          alerts_config: sanitizedAlerts,
          cadence: 'punctual',
          is_daily: false,
          status: 'pending',
        })
        .select('id')
        .single();

      if (!insertErr && inserted) {
        created += 1;
        const alertRows = buildFutureAlerts(inserted.id as string);
        if (alertRows.length > 0) {
          await admin.from('ontrack_alerts').insert(alertRows);
        }
      }
      continue;
    }

    const changed =
      existing.due_date !== ev.dueDate ||
      normalizeHHMM(existing.due_time) !== normalizeHHMM(ev.dueTime) ||
      existing.title !== ev.title ||
      (existing.notes ?? null) !== (ev.notes ?? null) ||
      (existing.type_id ?? null) !== (subscription.type_id ?? null) ||
      JSON.stringify(sanitizeAlertsForDueTime(existing.alerts_config, ev.dueTime)) !==
        JSON.stringify(sanitizedAlerts);

    if (changed) {
      const { error: updateErr } = await admin
        .from('ontrack_items')
        .update({
          title: ev.title,
          notes: ev.notes,
          type_id: subscription.type_id,
          due_date: ev.dueDate,
          due_time: ev.dueTime ? `${ev.dueTime}:00` : null,
          alerts_config: sanitizedAlerts,
        })
        .eq('id', existing.id);

      if (!updateErr) {
        updated += 1;
        await admin
          .from('ontrack_alerts')
          .delete()
          .eq('item_id', existing.id)
          .eq('status', 'pending');

        const alertRows = buildFutureAlerts(existing.id);
        if (alertRows.length > 0) {
          await admin.from('ontrack_alerts').insert(alertRows);
        }
      }
    }
  }

  // Delete future events removed or cancelled from the feed (cascades ontrack_alerts)
  const idsToDelete: string[] = [];
  for (const [uid, existing] of existingByUid.entries()) {
    if (!incomingByUid.has(uid)) {
      idsToDelete.push(existing.id);
    }
  }

  if (idsToDelete.length > 0) {
    const { error: delErr } = await admin.from('ontrack_items').delete().in('id', idsToDelete);
    if (!delErr) {
      deleted = idsToDelete.length;
    }
  }

  await admin
    .from('ontrack_calendar_subscriptions')
    .update({
      feed_url: validated.url,
      last_synced_at: nowIso,
      last_sync_status: 'ok',
      last_sync_error: null,
    })
    .eq('id', subscription.id);

  return {
    ok: true,
    created,
    updated,
    deleted,
    totalUpcoming: incomingByUid.size,
  };
}

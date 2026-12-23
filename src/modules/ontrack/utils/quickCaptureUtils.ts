import { RRule } from 'rrule';

import {
  type OnTrackAlertConfig,
  type OnTrackAlertUnit,
  type OnTrackItemKind,
  type OnTrackType,
} from '@/modules/ontrack/types';
import {
  addUniqueAlert,
  clampCustomAlertValue,
  sanitizeAlertsForDueTime,
} from '@/modules/ontrack/utils/alertUtils';
import { normalizeTimeHHMM } from '@/modules/ontrack/utils/dateUtils';
import { normalizeRRuleString } from '@/modules/ontrack/utils/rruleUtils';

export interface RawQuickCaptureAlert {
  unit?: unknown;
  value?: unknown;
  at_time?: unknown;
}

export interface RawQuickCaptureResponse {
  kind?: unknown;
  title?: unknown;
  due_date?: unknown;
  due_time?: unknown;
  type_id?: unknown;
  rrule?: unknown;
  alerts?: unknown;
  notes?: unknown;
  transcript?: unknown;
}

export interface OnTrackQuickCaptureDraft {
  kind: OnTrackItemKind;
  title: string;
  dueDate: string | null;
  dueTime: string | null;
  typeId: string | null;
  rrule: string | null;
  alertsConfig: OnTrackAlertConfig[];
  notes: string | null;
  transcript: string | null;
}

export interface SanitizeQuickCaptureContext {
  activeTypes: readonly OnTrackType[];
  todayIso: string;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_TITLE_LENGTH = 120;
const MAX_NOTES_LENGTH = 1000;

function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) {
    return false;
  }
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function sanitizeRRule(raw: unknown): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const normalized = normalizeRRuleString(raw);
  if (!normalized) {
    return null;
  }
  try {
    // Validate syntax against RFC 5545 parser used by OnTrack.
    RRule.fromString(normalized);
    return normalized;
  } catch {
    return null;
  }
}

function sanitizeAlertEntry(raw: unknown): OnTrackAlertConfig | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const candidate = raw as RawQuickCaptureAlert;
  const unit = candidate.unit;
  if (unit !== 'minutes' && unit !== 'hours' && unit !== 'days') {
    return null;
  }

  const numericValue = Number(candidate.value);
  if (!Number.isFinite(numericValue) || numericValue < 0) {
    return null;
  }

  // "El mismo día" is represented as { unit: 'days', value: 0 }.
  const rounded = Math.round(numericValue);
  let value: number;
  if (unit === 'days' && rounded === 0) {
    value = 0;
  } else {
    value = clampCustomAlertValue(rounded, unit as OnTrackAlertUnit);
  }

  const atTime =
    unit === 'days' && typeof candidate.at_time === 'string'
      ? normalizeTimeHHMM(candidate.at_time)
      : null;

  return {
    unit,
    value,
    at_time: atTime,
  };
}

function sanitizeAlertsList(raw: unknown, dueTime: string | null): OnTrackAlertConfig[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  let acc: OnTrackAlertConfig[] = [];
  for (const entry of raw) {
    const cleaned = sanitizeAlertEntry(entry);
    if (cleaned) {
      acc = addUniqueAlert(acc, cleaned);
    }
  }

  return sanitizeAlertsForDueTime(acc, dueTime);
}

/**
 * Deterministically validates and normalizes an AI-generated quick-capture payload
 * against OnTrack domain invariants (events always dated, valid active typeId,
 * valid RRULE, and no minute/hour alerts without a fixed dueTime).
 * Returns null if the resulting title is empty.
 */
export function sanitizeQuickCaptureDraft(
  raw: RawQuickCaptureResponse | null | undefined,
  context: SanitizeQuickCaptureContext,
): OnTrackQuickCaptureDraft | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const rawTitle = typeof raw.title === 'string' ? raw.title.replace(/\s+/g, ' ').trim() : '';
  if (!rawTitle) {
    return null;
  }
  const title = rawTitle.slice(0, MAX_TITLE_LENGTH).trim();

  const kind: OnTrackItemKind = raw.kind === 'event' ? 'event' : 'task';
  const rrule = sanitizeRRule(raw.rrule);

  const rawDate = typeof raw.due_date === 'string' ? raw.due_date.trim() : '';
  let dueDate: string | null = rawDate && isValidIsoDate(rawDate) ? rawDate : null;
  if ((kind === 'event' || rrule !== null) && dueDate === null) {
    dueDate = context.todayIso;
  }

  const dueTime =
    dueDate !== null && typeof raw.due_time === 'string' ? normalizeTimeHHMM(raw.due_time) : null;

  const rawTypeId = typeof raw.type_id === 'string' ? raw.type_id.trim() : '';
  const matchedType = rawTypeId
    ? (context.activeTypes.find((t) => t.id === rawTypeId && t.archived_at === null) ?? null)
    : null;
  const typeId = matchedType ? matchedType.id : null;

  const parsedAlerts = dueDate !== null ? sanitizeAlertsList(raw.alerts, dueTime) : [];
  const alertsConfig =
    parsedAlerts.length > 0
      ? parsedAlerts
      : dueDate !== null && matchedType && matchedType.default_alerts.length > 0
        ? sanitizeAlertsForDueTime(matchedType.default_alerts, dueTime)
        : [];

  const rawNotes = typeof raw.notes === 'string' ? raw.notes.trim() : '';
  const notes = rawNotes ? rawNotes.slice(0, MAX_NOTES_LENGTH) : null;

  const rawTranscript = typeof raw.transcript === 'string' ? raw.transcript.trim() : '';
  const transcript = rawTranscript || null;

  return {
    kind,
    title,
    dueDate,
    dueTime,
    typeId,
    rrule,
    alertsConfig,
    notes,
    transcript,
  };
}

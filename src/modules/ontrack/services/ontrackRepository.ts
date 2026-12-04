import {
  isSupabaseConfigured,
  supabase,
  supabasePublishableKey,
  supabaseUrl,
} from '@/core/supabase';
import {
  type OnTrackAlertConfig,
  type OnTrackCalendarSubscription,
  type OnTrackCategoryColor,
  type OnTrackItem,
  type OnTrackItemKind,
  type OnTrackSeries,
  type OnTrackType,
} from '@/modules/ontrack/types';
import { computeAlertFireAt, sanitizeAlertsForDueTime } from '@/modules/ontrack/utils/alertUtils';
import {
  addDaysToIsoDate,
  getTodayIsoInTimezone,
  normalizeTimeHHMM,
} from '@/modules/ontrack/utils/dateUtils';
import { normalizeAndValidateFeedUrl } from '@/modules/ontrack/utils/icsUtils';
import {
  classifyCadence,
  expandOccurrences,
  isDailyRule,
  MATERIALIZATION_HORIZON_DAYS,
  normalizeRRuleString,
} from '@/modules/ontrack/utils/rruleUtils';

export interface OnTrackSnapshot {
  types: OnTrackType[];
  series: OnTrackSeries[];
  items: OnTrackItem[];
  subscriptions: OnTrackCalendarSubscription[];
}

export interface UpsertSubscriptionInput {
  userId: string;
  id?: string;
  name: string;
  feedUrl: string;
  typeId: string | null;
  defaultAlerts: OnTrackAlertConfig[];
  enabled?: boolean;
}

export interface SyncSubscriptionResponse {
  ok: boolean;
  created: number;
  updated: number;
  deleted: number;
  totalUpcoming: number;
  error?: string;
}

export interface CreateOnTrackInput {
  userId: string;
  kind: OnTrackItemKind;
  title: string;
  notes: string | null;
  typeId: string | null;
  dueDate: string | null;
  dueTime: string | null;
  rrule: string | null;
  alertsConfig: OnTrackAlertConfig[];
  timezone: string;
  defaultAlertTime: string;
}

export interface UpdateOnTrackItemInput {
  item: OnTrackItem;
  title: string;
  notes: string | null;
  typeId: string | null;
  dueDate: string | null;
  dueTime: string | null;
  alertsConfig: OnTrackAlertConfig[];
  timezone: string;
  defaultAlertTime: string;
}

export interface UpsertTypeInput {
  userId: string;
  id?: string;
  name: string;
  color: OnTrackCategoryColor;
  defaultRRule: string | null;
  defaultTime: string | null;
  defaultAlerts: OnTrackAlertConfig[];
}

function buildAlertInsertRows(params: {
  userId: string;
  itemId: string;
  dueDate: string | null;
  dueTime: string | null;
  alertsConfig: OnTrackAlertConfig[];
  timezone: string;
  defaultAlertTime: string;
}) {
  if (!params.dueDate || params.alertsConfig.length === 0) {
    return [];
  }

  const safeAlerts = sanitizeAlertsForDueTime(params.alertsConfig, params.dueTime);
  if (safeAlerts.length === 0) {
    return [];
  }

  const nowMs = Date.now();
  return safeAlerts
    .map((alert) => {
      const fireAt = computeAlertFireAt({
        dueDate: params.dueDate!,
        dueTime: params.dueTime,
        alert,
        timezone: params.timezone,
        defaultAlertTime: params.defaultAlertTime,
      });

      return {
        user_id: params.userId,
        item_id: params.itemId,
        offset_unit: alert.unit,
        offset_value: alert.value,
        at_time: alert.at_time ? `${normalizeTimeHHMM(alert.at_time)}:00` : null,
        fire_at: fireAt.toISOString(),
        status: fireAt.getTime() > nowMs ? 'pending' : 'cancelled',
      };
    })
    .filter((row) => row.status === 'pending');
}

function toDbTime(hhmm: string | null | undefined): string | null {
  const normalized = normalizeTimeHHMM(hhmm);
  return normalized ? `${normalized}:00` : null;
}

export async function ensureSeededTypes(): Promise<void> {
  if (!isSupabaseConfigured) {
    return;
  }
  await supabase.rpc('ontrack_seed_default_types');
}

export async function fetchOnTrackSnapshot(userId: string): Promise<OnTrackSnapshot> {
  if (!isSupabaseConfigured) {
    return { types: [], series: [], items: [], subscriptions: [] };
  }

  await ensureSeededTypes();

  const [typesRes, seriesRes, itemsRes, subsRes] = await Promise.all([
    supabase
      .from('ontrack_types')
      .select('*')
      .eq('user_id', userId)
      .order('name', { ascending: true }),
    supabase
      .from('ontrack_series')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('ontrack_items')
      .select('*')
      .eq('user_id', userId)
      .neq('status', 'expired')
      .order('due_date', { ascending: true, nullsFirst: false }),
    supabase
      .from('ontrack_calendar_subscriptions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
  ]);

  if (typesRes.error) {
    throw new Error('No pudimos cargar tus tipos de OnTrack.');
  }
  if (seriesRes.error) {
    throw new Error('No pudimos cargar tus series recurrentes.');
  }
  if (itemsRes.error) {
    throw new Error('No pudimos cargar tus tareas y eventos.');
  }
  if (subsRes.error) {
    throw new Error('No pudimos cargar tus calendarios suscritos.');
  }

  return {
    types: (typesRes.data ?? []) as OnTrackType[],
    series: (seriesRes.data ?? []) as OnTrackSeries[],
    items: (itemsRes.data ?? []) as OnTrackItem[],
    subscriptions: (subsRes.data ?? []) as OnTrackCalendarSubscription[],
  };
}

export async function createItemOrSeries(input: CreateOnTrackInput): Promise<void> {
  const cleanTitle = input.title.trim();
  const cleanNotes = input.notes?.trim() ? input.notes.trim() : null;
  const normalizedRRule = normalizeRRuleString(input.rrule);
  const dueTimeDb = input.dueDate ? toDbTime(input.dueTime) : null;
  const sanitizedAlerts = input.dueDate
    ? sanitizeAlertsForDueTime(input.alertsConfig, dueTimeDb)
    : [];

  if (normalizedRRule && input.dueDate) {
    const cadence = classifyCadence(normalizedRRule);
    const daily = isDailyRule(normalizedRRule);
    const todayIso = getTodayIsoInTimezone(input.timezone);
    const horizonBase = input.dueDate > todayIso ? input.dueDate : todayIso;
    const materializedUntil = addDaysToIsoDate(horizonBase, MATERIALIZATION_HORIZON_DAYS);

    const { data: seriesRow, error: seriesError } = await supabase
      .from('ontrack_series')
      .insert({
        user_id: input.userId,
        kind: input.kind,
        title: cleanTitle,
        notes: cleanNotes,
        type_id: input.typeId,
        rrule: normalizedRRule,
        dtstart: input.dueDate,
        due_time: dueTimeDb,
        alerts_config: sanitizedAlerts,
        cadence,
        is_daily: daily,
        materialized_until: materializedUntil,
      })
      .select('*')
      .single();

    if (seriesError || !seriesRow) {
      throw new Error('No pudimos crear la serie recurrente.');
    }

    const dates = expandOccurrences(
      normalizedRRule,
      input.dueDate,
      input.dueDate,
      materializedUntil,
    );
    if (dates.length === 0) {
      return;
    }

    const itemRows = dates.map((occDate) => ({
      user_id: input.userId,
      series_id: (seriesRow as OnTrackSeries).id,
      occurrence_date: occDate,
      kind: input.kind,
      title: cleanTitle,
      notes: cleanNotes,
      type_id: input.typeId,
      due_date: occDate,
      due_time: dueTimeDb,
      alerts_config: sanitizedAlerts,
      cadence,
      is_daily: daily,
      status: 'pending',
    }));

    const { data: insertedItems, error: itemsError } = await supabase
      .from('ontrack_items')
      .insert(itemRows)
      .select('id, due_date, due_time');

    if (itemsError) {
      throw new Error('No pudimos generar las ocurrencias de la serie.');
    }

    const alertRows = (
      (insertedItems ?? []) as Pick<OnTrackItem, 'id' | 'due_date' | 'due_time'>[]
    ).flatMap((row) =>
      buildAlertInsertRows({
        userId: input.userId,
        itemId: row.id,
        dueDate: row.due_date,
        dueTime: row.due_time,
        alertsConfig: sanitizedAlerts,
        timezone: input.timezone,
        defaultAlertTime: input.defaultAlertTime,
      }),
    );

    if (alertRows.length > 0) {
      await supabase.from('ontrack_alerts').insert(alertRows);
    }
    return;
  }

  // Standalone item (non-recurring)
  const { data: insertedItem, error: itemError } = await supabase
    .from('ontrack_items')
    .insert({
      user_id: input.userId,
      kind: input.kind,
      title: cleanTitle,
      notes: cleanNotes,
      type_id: input.typeId,
      due_date: input.dueDate,
      due_time: dueTimeDb,
      alerts_config: sanitizedAlerts,
      cadence: 'punctual',
      is_daily: false,
      status: 'pending',
    })
    .select('id, due_date, due_time')
    .single();

  if (itemError || !insertedItem) {
    throw new Error('No pudimos guardar el elemento.');
  }

  const alertRows = buildAlertInsertRows({
    userId: input.userId,
    itemId: (insertedItem as OnTrackItem).id,
    dueDate: input.dueDate,
    dueTime: dueTimeDb,
    alertsConfig: sanitizedAlerts,
    timezone: input.timezone,
    defaultAlertTime: input.defaultAlertTime,
  });

  if (alertRows.length > 0) {
    await supabase.from('ontrack_alerts').insert(alertRows);
  }
}

export async function updateStandaloneItem(input: UpdateOnTrackItemInput): Promise<void> {
  const cleanTitle = input.title.trim();
  const cleanNotes = input.notes?.trim() ? input.notes.trim() : null;
  const dueTimeDb = input.dueDate ? toDbTime(input.dueTime) : null;
  const sanitizedAlerts = input.dueDate
    ? sanitizeAlertsForDueTime(input.alertsConfig, dueTimeDb)
    : [];

  const { error } = await supabase
    .from('ontrack_items')
    .update({
      title: cleanTitle,
      notes: cleanNotes,
      type_id: input.typeId,
      due_date: input.dueDate,
      due_time: dueTimeDb,
      alerts_config: sanitizedAlerts,
    })
    .eq('id', input.item.id);

  if (error) {
    throw new Error('No pudimos actualizar el elemento.');
  }

  // Rebuild pending alerts for this item
  await supabase
    .from('ontrack_alerts')
    .delete()
    .eq('item_id', input.item.id)
    .eq('status', 'pending');

  if (input.item.status === 'pending') {
    const alertRows = buildAlertInsertRows({
      userId: input.item.user_id,
      itemId: input.item.id,
      dueDate: input.dueDate,
      dueTime: dueTimeDb,
      alertsConfig: sanitizedAlerts,
      timezone: input.timezone,
      defaultAlertTime: input.defaultAlertTime,
    });
    if (alertRows.length > 0) {
      await supabase.from('ontrack_alerts').insert(alertRows);
    }
  }
}

export async function deleteItem(itemId: string): Promise<void> {
  const { error } = await supabase.from('ontrack_items').delete().eq('id', itemId);
  if (error) {
    throw new Error('No pudimos eliminar el elemento.');
  }
}

/**
 * Transitions a task between pending <-> completed or pending <-> omitted,
 * cancelling remaining alerts when finishing and reactivating future alerts when reverting.
 */
export async function setTaskStatus(params: {
  item: OnTrackItem;
  nextStatus: 'pending' | 'completed' | 'omitted';
  timezone: string;
  defaultAlertTime: string;
}): Promise<void> {
  if (params.item.kind !== 'task') {
    return;
  }

  const nowIso = new Date().toISOString();
  const payload =
    params.nextStatus === 'completed'
      ? { status: 'completed', completed_at: nowIso, omitted_at: null }
      : params.nextStatus === 'omitted'
        ? { status: 'omitted', omitted_at: nowIso, completed_at: null }
        : { status: 'pending', completed_at: null, omitted_at: null };

  const { error } = await supabase.from('ontrack_items').update(payload).eq('id', params.item.id);

  if (error) {
    throw new Error('No pudimos actualizar el estado de la tarea.');
  }

  if (params.nextStatus === 'completed' || params.nextStatus === 'omitted') {
    await supabase
      .from('ontrack_alerts')
      .update({ status: 'cancelled' })
      .eq('item_id', params.item.id)
      .eq('status', 'pending');
    return;
  }

  // Reverting from Finalizadas -> reactivate any future alerts for this occurrence
  await supabase
    .from('ontrack_alerts')
    .update({ status: 'pending' })
    .eq('item_id', params.item.id)
    .eq('status', 'cancelled')
    .gt('fire_at', nowIso);

  // If no alerts existed yet (e.g. legacy/edited), ensure future alerts exist
  const { count } = await supabase
    .from('ontrack_alerts')
    .select('id', { count: 'exact', head: true })
    .eq('item_id', params.item.id)
    .in('status', ['pending', 'sent']);

  if ((count ?? 0) === 0 && params.item.due_date && params.item.alerts_config.length > 0) {
    const alertRows = buildAlertInsertRows({
      userId: params.item.user_id,
      itemId: params.item.id,
      dueDate: params.item.due_date,
      dueTime: params.item.due_time,
      alertsConfig: params.item.alerts_config,
      timezone: params.timezone,
      defaultAlertTime: params.defaultAlertTime,
    });
    if (alertRows.length > 0) {
      await supabase.from('ontrack_alerts').insert(alertRows);
    }
  }
}

export async function createType(input: UpsertTypeInput): Promise<void> {
  const defaultTimeDb = toDbTime(input.defaultTime);
  const sanitizedAlerts = sanitizeAlertsForDueTime(input.defaultAlerts, defaultTimeDb);
  const { error } = await supabase.from('ontrack_types').insert({
    user_id: input.userId,
    name: input.name.trim(),
    color: input.color,
    default_rrule: normalizeRRuleString(input.defaultRRule),
    default_time: defaultTimeDb,
    default_alerts: sanitizedAlerts,
  });

  if (error) {
    throw new Error(
      error.code === '23505'
        ? 'Ya tienes un tipo activo con ese nombre.'
        : 'No pudimos crear el tipo.',
    );
  }
}

export async function countActivePendingItemsForType(
  userId: string,
  typeId: string,
  todayIso: string,
): Promise<number> {
  const { count } = await supabase
    .from('ontrack_items')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('type_id', typeId)
    .eq('status', 'pending')
    .or(`due_date.is.null,due_date.gte.${todayIso}`);

  return count ?? 0;
}

export async function updateType(params: {
  input: UpsertTypeInput;
  propagateToPending: boolean;
  timezone: string;
  defaultAlertTime: string;
}): Promise<void> {
  const { input, propagateToPending, timezone, defaultAlertTime } = params;
  if (!input.id) {
    throw new Error('Falta el identificador del tipo.');
  }

  const normalizedRRule = normalizeRRuleString(input.defaultRRule);
  const defaultTimeDb = toDbTime(input.defaultTime);
  const sanitizedDefaultAlerts = sanitizeAlertsForDueTime(input.defaultAlerts, defaultTimeDb);

  const { error } = await supabase
    .from('ontrack_types')
    .update({
      name: input.name.trim(),
      color: input.color,
      default_rrule: normalizedRRule,
      default_time: defaultTimeDb,
      default_alerts: sanitizedDefaultAlerts,
    })
    .eq('id', input.id);

  if (error) {
    throw new Error(
      error.code === '23505'
        ? 'Ya tienes otro tipo activo con ese nombre.'
        : 'No pudimos actualizar el tipo.',
    );
  }

  if (!propagateToPending) {
    return;
  }

  const todayIso = getTodayIsoInTimezone(timezone);

  // Propagate time and alerts to current/future pending items of this type (never finished/past)
  const { data: pendingItems } = await supabase
    .from('ontrack_items')
    .select('id, user_id, due_date, due_time')
    .eq('user_id', input.userId)
    .eq('type_id', input.id)
    .eq('status', 'pending')
    .or(`due_date.is.null,due_date.gte.${todayIso}`);

  const rows = (pendingItems ?? []) as Pick<
    OnTrackItem,
    'id' | 'user_id' | 'due_date' | 'due_time'
  >[];
  for (const row of rows) {
    const nextDueTime = row.due_date ? defaultTimeDb : null;
    const itemAlerts = row.due_date
      ? sanitizeAlertsForDueTime(sanitizedDefaultAlerts, nextDueTime)
      : [];
    await supabase
      .from('ontrack_items')
      .update({
        due_time: nextDueTime,
        alerts_config: itemAlerts,
      })
      .eq('id', row.id);

    await supabase.from('ontrack_alerts').delete().eq('item_id', row.id).eq('status', 'pending');

    const alertRows = buildAlertInsertRows({
      userId: row.user_id,
      itemId: row.id,
      dueDate: row.due_date,
      dueTime: nextDueTime,
      alertsConfig: itemAlerts,
      timezone,
      defaultAlertTime,
    });
    if (alertRows.length > 0) {
      await supabase.from('ontrack_alerts').insert(alertRows);
    }
  }
}

export async function archiveType(typeId: string): Promise<void> {
  const { error } = await supabase
    .from('ontrack_types')
    .update({ archived_at: new Date().toISOString() })
    .eq('id', typeId);

  if (error) {
    throw new Error('No pudimos ocultar el tipo.');
  }
}

export async function restoreType(typeId: string): Promise<void> {
  const { error } = await supabase
    .from('ontrack_types')
    .update({ archived_at: null })
    .eq('id', typeId);

  if (error) {
    throw new Error(
      error.code === '23505'
        ? 'Ya existe un tipo activo con ese mismo nombre.'
        : 'No pudimos reactivar el tipo.',
    );
  }
}

export async function updateSeriesFutureOccurrences(params: {
  series: OnTrackSeries;
  title: string;
  notes: string | null;
  typeId: string | null;
  rrule: string;
  dtstart?: string;
  dueTime: string | null;
  alertsConfig: OnTrackAlertConfig[];
  timezone: string;
  defaultAlertTime: string;
}): Promise<void> {
  const normalizedRRule = normalizeRRuleString(params.rrule);
  if (!normalizedRRule) {
    throw new Error('La regla de repetición no es válida.');
  }

  const todayIso = getTodayIsoInTimezone(params.timezone);
  const nextDtstart = params.dtstart ?? params.series.dtstart;
  const expandFrom = nextDtstart > todayIso ? nextDtstart : todayIso;
  const horizonUntil = addDaysToIsoDate(expandFrom, MATERIALIZATION_HORIZON_DAYS);
  const cadence = classifyCadence(normalizedRRule);
  const daily = isDailyRule(normalizedRRule);
  const dueTimeDb = toDbTime(params.dueTime);
  const sanitizedAlerts = sanitizeAlertsForDueTime(params.alertsConfig, dueTimeDb);
  const cleanTitle = params.title.trim();
  const cleanNotes = params.notes?.trim() ? params.notes.trim() : null;

  const { error: seriesError } = await supabase
    .from('ontrack_series')
    .update({
      title: cleanTitle,
      notes: cleanNotes,
      type_id: params.typeId,
      rrule: normalizedRRule,
      dtstart: nextDtstart,
      due_time: dueTimeDb,
      alerts_config: sanitizedAlerts,
      cadence,
      is_daily: daily,
      materialized_until: horizonUntil,
    })
    .eq('id', params.series.id);

  if (seriesError) {
    throw new Error('No pudimos actualizar la serie recurrente.');
  }

  // Delete all pending occurrences from today onward (cascades to ontrack_alerts; preserves completed/omitted history)
  const { error: cleanupError } = await supabase
    .from('ontrack_items')
    .delete()
    .eq('series_id', params.series.id)
    .eq('status', 'pending')
    .gte('due_date', todayIso);

  if (cleanupError) {
    throw new Error('No pudimos limpiar las ocurrencias futuras anteriores.');
  }

  const dates = expandOccurrences(normalizedRRule, nextDtstart, expandFrom, horizonUntil);
  if (dates.length === 0) {
    return;
  }

  // Avoid colliding with occurrences already completed/omitted today or in the future
  const { data: existingRows } = await supabase
    .from('ontrack_items')
    .select('occurrence_date')
    .eq('series_id', params.series.id)
    .gte('occurrence_date', expandFrom);

  const existingDates = new Set(
    ((existingRows ?? []) as { occurrence_date: string | null }[])
      .map((r) => r.occurrence_date)
      .filter(Boolean),
  );

  const newDates = dates.filter((d) => !existingDates.has(d));
  if (newDates.length === 0) {
    return;
  }

  const itemRows = newDates.map((occDate) => ({
    user_id: params.series.user_id,
    series_id: params.series.id,
    occurrence_date: occDate,
    kind: params.series.kind,
    title: cleanTitle,
    notes: cleanNotes,
    type_id: params.typeId,
    due_date: occDate,
    due_time: dueTimeDb,
    alerts_config: sanitizedAlerts,
    cadence,
    is_daily: daily,
    status: 'pending',
  }));

  const { data: insertedItems } = await supabase
    .from('ontrack_items')
    .insert(itemRows)
    .select('id, due_date, due_time');

  const alertRows = (
    (insertedItems ?? []) as Pick<OnTrackItem, 'id' | 'due_date' | 'due_time'>[]
  ).flatMap((row) =>
    buildAlertInsertRows({
      userId: params.series.user_id,
      itemId: row.id,
      dueDate: row.due_date,
      dueTime: row.due_time,
      alertsConfig: sanitizedAlerts,
      timezone: params.timezone,
      defaultAlertTime: params.defaultAlertTime,
    }),
  );

  if (alertRows.length > 0) {
    await supabase.from('ontrack_alerts').insert(alertRows);
  }
}

export async function deleteSeriesAndFuturePending(
  seriesId: string,
  todayIso: string,
): Promise<void> {
  // Remove future pending occurrences; keep past completed/omitted history (series_id becomes NULL)
  await supabase
    .from('ontrack_items')
    .delete()
    .eq('series_id', seriesId)
    .eq('status', 'pending')
    .gte('due_date', todayIso);

  const { error } = await supabase.from('ontrack_series').delete().eq('id', seriesId);
  if (error) {
    throw new Error('No pudimos eliminar la serie recurrente.');
  }
}

export async function upsertCalendarSubscription(
  input: UpsertSubscriptionInput,
): Promise<OnTrackCalendarSubscription> {
  const cleanName = input.name.trim();
  if (!cleanName) {
    throw new Error('Escribe un nombre para el calendario.');
  }

  const validated = normalizeAndValidateFeedUrl(input.feedUrl);
  if (validated.error || !validated.url) {
    throw new Error(validated.error ?? 'Enlace de calendario inválido.');
  }

  if (input.id) {
    const { data, error } = await supabase
      .from('ontrack_calendar_subscriptions')
      .update({
        name: cleanName,
        feed_url: validated.url,
        type_id: input.typeId,
        default_alerts: input.defaultAlerts,
        ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
      })
      .eq('id', input.id)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error('No pudimos actualizar la suscripción.');
    }
    return data as OnTrackCalendarSubscription;
  }

  const { data, error } = await supabase
    .from('ontrack_calendar_subscriptions')
    .insert({
      user_id: input.userId,
      name: cleanName,
      feed_url: validated.url,
      type_id: input.typeId,
      default_alerts: input.defaultAlerts,
      enabled: input.enabled ?? true,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error('No pudimos guardar la suscripción.');
  }
  return data as OnTrackCalendarSubscription;
}

export async function toggleCalendarSubscriptionEnabled(
  subscriptionId: string,
  enabled: boolean,
): Promise<void> {
  const { error } = await supabase
    .from('ontrack_calendar_subscriptions')
    .update({ enabled })
    .eq('id', subscriptionId);

  if (error) {
    throw new Error('No pudimos actualizar el estado de la suscripción.');
  }
}

export async function syncCalendarSubscription(
  subscriptionId: string,
): Promise<SyncSubscriptionResponse> {
  if (!isSupabaseConfigured) {
    return {
      ok: false,
      created: 0,
      updated: 0,
      deleted: 0,
      totalUpcoming: 0,
      error: 'Supabase no está configurado.',
    };
  }

  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) {
    return {
      ok: false,
      created: 0,
      updated: 0,
      deleted: 0,
      totalUpcoming: 0,
      error: 'No hay una sesión activa.',
    };
  }

  const response = await fetch(`${supabaseUrl}/functions/v1/ontrack-sync-ics`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: supabasePublishableKey,
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ subscriptionId }),
  });

  const json = (await response.json().catch(() => null)) as SyncSubscriptionResponse | null;

  if (!response.ok || !json?.ok) {
    return {
      ok: false,
      created: 0,
      updated: 0,
      deleted: 0,
      totalUpcoming: 0,
      error: json?.error ?? 'No pudimos sincronizar este calendario.',
    };
  }

  return json;
}

export async function deleteCalendarSubscription(
  subscriptionId: string,
  todayIso: string,
): Promise<void> {
  // 1. Delete future synced events (cascades ontrack_alerts)
  const { error: deleteFutureErr } = await supabase
    .from('ontrack_items')
    .delete()
    .eq('subscription_id', subscriptionId)
    .gte('due_date', todayIso);

  if (deleteFutureErr) {
    throw new Error('No pudimos limpiar los eventos futuros del calendario.');
  }

  // 2. Preserve past history by detaching subscription_id
  await supabase
    .from('ontrack_items')
    .update({ subscription_id: null })
    .eq('subscription_id', subscriptionId)
    .lt('due_date', todayIso);

  // 3. Delete subscription row
  const { error: deleteSubErr } = await supabase
    .from('ontrack_calendar_subscriptions')
    .delete()
    .eq('id', subscriptionId);

  if (deleteSubErr) {
    throw new Error('No pudimos eliminar la suscripción.');
  }
}

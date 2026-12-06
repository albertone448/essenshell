import rrulePkg from 'npm:rrule@2.8.1';

import { jsonResponse } from '../_shared/cors.ts';
import { sendBrevoEmail } from '../_shared/email.ts';
import { type SubscriptionRow, syncSubscriptionInDb } from '../_shared/icsSync.ts';
import {
  buildOnTrackDailyDigest,
  type DailyDigestRawItem,
  type DailyDigestTypeInfo,
  renderOnTrackDailyEmail,
} from '../_shared/ontrackDailyEmail.ts';
import { formatOnTrackTelegramNotification } from '../_shared/ontrackTelegramFormat.ts';
import { createAdminClient } from '../_shared/supabaseAdmin.ts';
import {
  escapeTelegramHtml,
  safeEqual,
  sendModuleTelegramNotification,
} from '../_shared/telegram.ts';

const { RRule } = rrulePkg;

const HORIZON_DAYS = 90;
const SKIP_REASONS = new Set([
  'module_disabled',
  'module_muted',
  'notifications_paused',
  'telegram_not_linked',
]);

const WEEKDAYS_ES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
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

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isoDateToUtcMidnight(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
}

function toIsoDateUtc(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

function addDays(isoDate: string, days: number): string {
  const d = isoDateToUtcMidnight(isoDate);
  d.setUTCDate(d.getUTCDate() + days);
  return toIsoDateUtc(d);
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

function getLocalHHMM(timezone: string, now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone || 'America/Costa_Rica',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);

  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${hour}:${minute}`;
}

function getPreviousMonthRange(todayIso: string): {
  monthStart: string;
  monthEnd: string;
  monthTitle: string;
  daysInMonth: number;
} {
  const [y, m] = todayIso.split('-').map(Number);
  const prevStart = new Date(Date.UTC(y, m - 2, 1));
  const prevEnd = new Date(Date.UTC(y, m - 1, 0));
  const py = prevStart.getUTCFullYear();
  const pm = prevStart.getUTCMonth();
  const daysInMonth = prevEnd.getUTCDate();
  const monthName = MONTHS_ES[pm] ?? '';
  return {
    monthStart: `${py}-${pad2(pm + 1)}-01`,
    monthEnd: `${py}-${pad2(pm + 1)}-${pad2(daysInMonth)}`,
    monthTitle: `${monthName.charAt(0).toUpperCase()}${monthName.slice(1)} ${py}`,
    daysInMonth,
  };
}

function formatTime12hEs(time: string | null): string | null {
  if (!time) return null;
  const match = /^(\d{1,2}):(\d{2})/.exec(time);
  if (!match) return null;
  const h24 = Number(match[1]);
  const m = match[2];
  const period = h24 >= 12 ? 'p. m.' : 'a. m.';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${m} ${period}`;
}

function formatDateWordsEs(isoDate: string, todayIso: string): string {
  if (isoDate === todayIso) return 'Hoy';
  if (isoDate === addDays(todayIso, 1)) return 'Mañana';
  const d = isoDateToUtcMidnight(isoDate);
  return `${WEEKDAYS_ES[d.getUTCDay()]} ${d.getUTCDate()} de ${MONTHS_ES[d.getUTCMonth()]}`;
}

function zonedDateTimeToUtc(isoDate: string, hhmm: string, timezone: string): Date {
  const [year, month, day] = isoDate.split('-').map(Number);
  const [hour, minute] = hhmm.slice(0, 5).split(':').map(Number);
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

    return Date.UTC(y, mo - 1, d, h, mi, s, 0) - instant.getTime();
  };

  const firstGuess = new Date(targetUtcMs - getOffsetMs(new Date(targetUtcMs)));
  return new Date(targetUtcMs - getOffsetMs(firstGuess));
}

interface AlertConfig {
  unit: 'minutes' | 'hours' | 'days';
  value: number;
  at_time: string | null;
}

function computeFireAt(
  dueDate: string,
  dueTime: string | null,
  alert: AlertConfig,
  timezone: string,
  defaultAlertTime: string,
): Date {
  const fallback = defaultAlertTime.slice(0, 5) || '07:00';
  if (alert.unit === 'days') {
    const targetDate = addDays(dueDate, -alert.value);
    const fireTime = alert.at_time ? alert.at_time.slice(0, 5) : fallback;
    return zonedDateTimeToUtc(targetDate, fireTime, timezone);
  }
  const anchorTime = dueTime ? dueTime.slice(0, 5) : fallback;
  const anchorUtc = zonedDateTimeToUtc(dueDate, anchorTime, timezone);
  const deltaMs = alert.unit === 'hours' ? alert.value * 3_600_000 : alert.value * 60_000;
  return new Date(anchorUtc.getTime() - deltaMs);
}

Deno.serve(async (req) => {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  const expectedSecret = Deno.env.get('CRON_SECRET');
  const receivedSecret = req.headers.get('x-cron-secret') ?? '';

  if (!expectedSecret || !safeEqual(receivedSecret, expectedSecret)) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  try {
    const admin = createAdminClient();
    const nowIso = new Date().toISOString();

    // Load user timezone/default_alert_time/email preferences map (also serves as DB heartbeat)
    const { data: profiles, error: profilesError } = await admin
      .from('profiles')
      .select(
        'id, display_name, timezone, default_alert_time, notifications_enabled, ontrack_daily_email_enabled',
      );

    if (profilesError) {
      return jsonResponse({ ok: false, error: 'Database heartbeat failed.' }, 500);
    }

    const profileMap = new Map<
      string,
      {
        displayName: string | null;
        timezone: string;
        defaultAlertTime: string;
        notificationsEnabled: boolean;
        ontrackDailyEmailEnabled: boolean;
      }
    >();
    for (const p of profiles ?? []) {
      profileMap.set(p.id, {
        displayName: p.display_name ?? null,
        timezone: p.timezone || 'America/Costa_Rica',
        defaultAlertTime: (p.default_alert_time || '07:00:00').slice(0, 5),
        notificationsEnabled: p.notifications_enabled ?? true,
        ontrackDailyEmailEnabled: p.ontrack_daily_email_enabled ?? false,
      });
    }

    // 1. Dispatch due OnTrack alerts (atomic claim per alert)
    let alertsSent = 0;
    let alertsSkipped = 0;
    let alertsFailed = 0;

    const { data: dueAlerts } = await admin
      .from('ontrack_alerts')
      .select('id, user_id, item_id, fire_at')
      .eq('status', 'pending')
      .lte('fire_at', nowIso)
      .order('fire_at', { ascending: true })
      .limit(50);

    for (const alert of dueAlerts ?? []) {
      // Atomic claim prevents duplicate sends if two cron runs overlap
      const { data: claimed } = await admin
        .from('ontrack_alerts')
        .update({ status: 'sent', sent_at: nowIso })
        .eq('id', alert.id)
        .eq('status', 'pending')
        .select('id')
        .maybeSingle();

      if (!claimed) {
        continue;
      }

      const { data: item } = await admin
        .from('ontrack_items')
        .select('id, kind, title, due_date, due_time, status, type_id, subscription_id, notes')
        .eq('id', alert.item_id)
        .maybeSingle();

      if (!item || item.status !== 'pending') {
        await admin.from('ontrack_alerts').update({ status: 'cancelled' }).eq('id', alert.id);
        alertsSkipped += 1;
        continue;
      }

      let typeName: string | null = null;
      if (item.type_id) {
        const { data: typeRow } = await admin
          .from('ontrack_types')
          .select('name')
          .eq('id', item.type_id)
          .maybeSingle();
        typeName = typeRow?.name ?? null;
      }

      let subscriptionName: string | null = null;
      if (item.subscription_id) {
        const { data: subRow } = await admin
          .from('ontrack_calendar_subscriptions')
          .select('name')
          .eq('id', item.subscription_id)
          .maybeSingle();
        subscriptionName = subRow?.name ?? null;
      }

      const userPref = profileMap.get(alert.user_id) ?? {
        timezone: 'America/Costa_Rica',
        defaultAlertTime: '07:00',
      };
      const todayIso = getTodayInTimezone(userPref.timezone);

      const formatted = formatOnTrackTelegramNotification({
        kind: item.kind === 'event' ? 'event' : 'task',
        title: item.title,
        dueDate: item.due_date ?? null,
        dueTime: item.due_time ?? null,
        todayIso,
        typeName,
        subscriptionName,
        notes: item.notes ?? null,
      });

      const replyMarkup =
        item.kind === 'task'
          ? {
              inline_keyboard: [
                [
                  { text: '✓ Hecho', callback_data: `ot:done:${item.id}` },
                  { text: 'Omitir', callback_data: `ot:omit:${item.id}` },
                ],
              ],
            }
          : undefined;

      const delivery = await sendModuleTelegramNotification({
        admin,
        userId: alert.user_id,
        moduleId: 'ontrack',
        moduleTag: 'OnTrack',
        title: item.title,
        body: formatted.plainText,
        htmlMessage: formatted.html,
        plainFallback: formatted.plainText,
        replyMarkup,
      });

      if (delivery.sent) {
        if (delivery.messageId) {
          await admin
            .from('ontrack_alerts')
            .update({ telegram_message_id: delivery.messageId })
            .eq('id', alert.id);
        }
        alertsSent += 1;
      } else if (delivery.reason && SKIP_REASONS.has(delivery.reason)) {
        // Missed alerts while disabled/muted are intentionally dropped, never queued for later flood
        await admin
          .from('ontrack_alerts')
          .update({ status: 'cancelled', error_message: delivery.reason })
          .eq('id', alert.id);
        alertsSkipped += 1;
      } else {
        await admin
          .from('ontrack_alerts')
          .update({ status: 'failed', error_message: delivery.reason ?? 'Unknown Telegram error' })
          .eq('id', alert.id);
        alertsFailed += 1;
      }
    }

    // 2. Expire past daily tasks per user timezone
    let dailyExpired = 0;
    for (const [userId, pref] of profileMap.entries()) {
      const todayIso = getTodayInTimezone(pref.timezone);
      const { data: expiredRows } = await admin
        .from('ontrack_items')
        .update({ status: 'expired' })
        .eq('user_id', userId)
        .eq('kind', 'task')
        .eq('is_daily', true)
        .eq('status', 'pending')
        .lt('due_date', todayIso)
        .select('id');

      if (expiredRows && expiredRows.length > 0) {
        dailyExpired += expiredRows.length;
        await admin
          .from('ontrack_alerts')
          .update({ status: 'cancelled' })
          .in(
            'item_id',
            expiredRows.map((r) => r.id),
          )
          .eq('status', 'pending');
      }
    }

    // 3. Extend 90-day materialization horizon for active series
    let occurrencesAdded = 0;
    const { data: allSeries } = await admin.from('ontrack_series').select('*');

    for (const series of allSeries ?? []) {
      const pref = profileMap.get(series.user_id) ?? {
        timezone: 'America/Costa_Rica',
        defaultAlertTime: '07:00',
      };
      const todayIso = getTodayInTimezone(pref.timezone);
      const targetUntil = addDays(todayIso, HORIZON_DAYS);

      if (series.materialized_until && series.materialized_until >= targetUntil) {
        continue;
      }

      const expandFrom = series.materialized_until
        ? addDays(series.materialized_until, 1)
        : todayIso;

      try {
        const parsed = RRule.parseString(series.rrule);
        parsed.dtstart = isoDateToUtcMidnight(series.dtstart);
        const rule = new RRule(parsed);
        const dates = rule
          .between(isoDateToUtcMidnight(expandFrom), isoDateToUtcMidnight(targetUntil), true)
          .map(toIsoDateUtc);

        if (dates.length > 0) {
          const itemRows = dates.map((occDate) => ({
            user_id: series.user_id,
            series_id: series.id,
            occurrence_date: occDate,
            kind: series.kind,
            title: series.title,
            notes: series.notes,
            type_id: series.type_id,
            due_date: occDate,
            due_time: series.due_time,
            alerts_config: series.alerts_config ?? [],
            cadence: series.cadence,
            is_daily: series.is_daily,
            status: 'pending',
          }));

          const { data: inserted } = await admin
            .from('ontrack_items')
            .upsert(itemRows, { onConflict: 'series_id,occurrence_date', ignoreDuplicates: true })
            .select('id, due_date, due_time');

          const alertsConfig = (series.alerts_config ?? []) as AlertConfig[];
          const nowMs = Date.now();
          const newAlerts = (inserted ?? []).flatMap((itemRow) => {
            if (!itemRow.due_date) return [];
            return alertsConfig
              .map((cfg) => {
                const fireAt = computeFireAt(
                  itemRow.due_date,
                  itemRow.due_time,
                  cfg,
                  pref.timezone,
                  pref.defaultAlertTime,
                );
                return {
                  user_id: series.user_id,
                  item_id: itemRow.id,
                  offset_unit: cfg.unit,
                  offset_value: cfg.value,
                  at_time: cfg.at_time ? `${cfg.at_time.slice(0, 5)}:00` : null,
                  fire_at: fireAt.toISOString(),
                  status: 'pending',
                };
              })
              .filter((a) => Date.parse(a.fire_at) > nowMs);
          });

          if (newAlerts.length > 0) {
            await admin.from('ontrack_alerts').insert(newAlerts);
          }

          occurrencesAdded += (inserted ?? []).length;
        }

        await admin
          .from('ontrack_series')
          .update({ materialized_until: targetUntil })
          .eq('id', series.id);
      } catch {
        // Skip malformed series without breaking other users' cron execution
      }
    }

    // 4. OnPace gentle notifications (empty_day reminder & day-1 monthly_summary)
    let onpaceEmptyDaySent = 0;
    let onpaceMonthlySent = 0;

    const { data: onpaceUsers } = await admin
      .from('user_modules')
      .select('user_id')
      .eq('module_id', 'onpace')
      .eq('enabled', true)
      .eq('notifications_muted', false);

    for (const row of onpaceUsers ?? []) {
      const userId = row.user_id as string;
      const pref = profileMap.get(userId) ?? {
        timezone: 'America/Costa_Rica',
        defaultAlertTime: '07:00',
      };
      const todayIso = getTodayInTimezone(pref.timezone);
      const localHHMM = getLocalHHMM(pref.timezone);

      if (localHHMM < pref.defaultAlertTime) {
        continue;
      }

      // 4A. Empty-day reminder for yesterday
      const yesterdayIso = addDays(todayIso, -1);
      const { data: existingEmptyLog } = await admin
        .from('onpace_notification_log')
        .select('id')
        .eq('user_id', userId)
        .eq('kind', 'empty_day')
        .eq('ref_date', yesterdayIso)
        .maybeSingle();

      if (!existingEmptyLog) {
        const todayStartUtcIso = zonedDateTimeToUtc(todayIso, '00:00', pref.timezone).toISOString();

        // First-day grace: require at least one habit started <= yesterday or field created before today
        const [habitGraceRes, fieldGraceRes] = await Promise.all([
          admin
            .from('onpace_habits')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', userId)
            .lte('started_on', yesterdayIso),
          admin
            .from('onpace_reflection_fields')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', userId)
            .lt('created_at', todayStartUtcIso),
        ]);

        const eligibleForEmptyDay =
          (habitGraceRes.count ?? 0) > 0 || (fieldGraceRes.count ?? 0) > 0;

        if (eligibleForEmptyDay) {
          const [yLogsRes, yEntriesRes] = await Promise.all([
            admin
              .from('onpace_habit_logs')
              .select('habit_id', { count: 'exact', head: true })
              .eq('user_id', userId)
              .eq('log_date', yesterdayIso),
            admin
              .from('onpace_reflection_entries')
              .select('content')
              .eq('user_id', userId)
              .eq('entry_date', yesterdayIso),
          ]);

          const hasNonEmptyReflection = (yEntriesRes.data ?? []).some(
            (e) => typeof e.content === 'string' && e.content.trim().length > 0,
          );
          const yesterdayHadActivity = (yLogsRes.count ?? 0) > 0 || hasNonEmptyReflection;

          if (yesterdayHadActivity) {
            await admin.from('onpace_notification_log').upsert(
              {
                user_id: userId,
                kind: 'empty_day',
                ref_date: yesterdayIso,
                status: 'skipped',
              },
              { onConflict: 'user_id,kind,ref_date', ignoreDuplicates: true },
            );
          } else {
            const { data: claimed } = await admin
              .from('onpace_notification_log')
              .upsert(
                {
                  user_id: userId,
                  kind: 'empty_day',
                  ref_date: yesterdayIso,
                  status: 'sent',
                },
                { onConflict: 'user_id,kind,ref_date', ignoreDuplicates: true },
              )
              .select('id')
              .maybeSingle();

            if (claimed) {
              const delivery = await sendModuleTelegramNotification({
                admin,
                userId,
                moduleId: 'onpace',
                moduleTag: 'OnPace',
                title: 'Ayer quedó en blanco',
                body: 'Cuando tengas un minuto, puedes registrar cómo te fue — sin presión.',
              });

              if (delivery.sent) {
                onpaceEmptyDaySent += 1;
              } else {
                await admin
                  .from('onpace_notification_log')
                  .update({
                    status:
                      delivery.reason && SKIP_REASONS.has(delivery.reason) ? 'skipped' : 'failed',
                    error_message: delivery.reason ?? 'Unknown Telegram error',
                  })
                  .eq('id', claimed.id);
              }
            }
          }
        }
      }

      // 4B. Day-1 monthly summary for the closed previous month
      if (todayIso.endsWith('-01')) {
        const prev = getPreviousMonthRange(todayIso);
        const { data: existingMonthlyLog } = await admin
          .from('onpace_notification_log')
          .select('id')
          .eq('user_id', userId)
          .eq('kind', 'monthly_summary')
          .eq('ref_date', prev.monthStart)
          .maybeSingle();

        if (!existingMonthlyLog) {
          const { data: claimed } = await admin
            .from('onpace_notification_log')
            .upsert(
              {
                user_id: userId,
                kind: 'monthly_summary',
                ref_date: prev.monthStart,
                status: 'sent',
              },
              { onConflict: 'user_id,kind,ref_date', ignoreDuplicates: true },
            )
            .select('id')
            .maybeSingle();

          if (claimed) {
            const [habitsRes, periodsRes, logsRes, goalsRes, goalItemsRes] = await Promise.all([
              admin
                .from('onpace_habits')
                .select('id, name, started_on, archived_at, position')
                .eq('user_id', userId)
                .order('position', { ascending: true }),
              admin
                .from('onpace_habit_periods')
                .select('habit_id, started_on, ended_on')
                .eq('user_id', userId)
                .lte('started_on', prev.monthEnd)
                .or(`ended_on.is.null,ended_on.gt.${prev.monthStart}`),
              admin
                .from('onpace_habit_logs')
                .select('habit_id, log_date')
                .eq('user_id', userId)
                .gte('log_date', prev.monthStart)
                .lte('log_date', prev.monthEnd),
              admin
                .from('onpace_monthly_goals')
                .select('id, title, target_count, position')
                .eq('user_id', userId)
                .eq('month_start', prev.monthStart)
                .order('position', { ascending: true }),
              admin
                .from('onpace_monthly_goal_items')
                .select('goal_id, content')
                .eq('user_id', userId)
                .eq('month_start', prev.monthStart),
            ]);

            const periodsByHabit = new Map<
              string,
              { started_on: string; ended_on: string | null }[]
            >();
            for (const p of periodsRes.data ?? []) {
              const list = periodsByHabit.get(p.habit_id) ?? [];
              list.push({
                started_on: String(p.started_on),
                ended_on: p.ended_on ? String(p.ended_on) : null,
              });
              periodsByHabit.set(p.habit_id, list);
            }

            const logsByHabit = new Map<string, number>();
            for (const l of logsRes.data ?? []) {
              logsByHabit.set(l.habit_id, (logsByHabit.get(l.habit_id) ?? 0) + 1);
            }

            const countActiveDaysInClosedMonth = (
              periods: { started_on: string; ended_on: string | null }[],
            ): number => {
              let activeDays = 0;
              for (let d = 1; d <= prev.daysInMonth; d += 1) {
                const dayIso = `${prev.monthStart.slice(0, 8)}${String(d).padStart(2, '0')}`;
                const active = periods.some(
                  (p) => p.started_on <= dayIso && (p.ended_on === null || dayIso < p.ended_on),
                );
                if (active) activeDays += 1;
              }
              return activeDays;
            };

            const eligibleHabits = (habitsRes.data ?? [])
              .map((h) => {
                const periods = periodsByHabit.get(h.id) ?? [];
                const activeDays = countActiveDaysInClosedMonth(periods);
                const count = logsByHabit.get(h.id) ?? 0;
                return { habit: h, activeDays, count };
              })
              .filter((entry) => entry.activeDays > 0 || entry.count > 0);

            const lines: string[] = [];
            if (eligibleHabits.length > 0) {
              lines.push('<b>Hábitos</b>');
              for (const { habit, activeDays, count } of eligibleHabits) {
                const denom = Math.max(1, activeDays);
                lines.push(`• ${escapeTelegramHtml(habit.name)}: ${count}/${denom} días`);
              }
            }

            const goals = goalsRes.data ?? [];
            if (goals.length > 0) {
              if (lines.length > 0) lines.push('');
              lines.push('<b>Metas</b>');
              for (const g of goals) {
                const completed = (goalItemsRes.data ?? []).filter(
                  (i) =>
                    i.goal_id === g.id &&
                    typeof i.content === 'string' &&
                    i.content.trim().length > 0,
                ).length;
                if (g.target_count !== null) {
                  const extra = Math.max(0, completed - g.target_count);
                  const suffix = extra > 0 ? ` (+${extra})` : '';
                  lines.push(
                    `• ${escapeTelegramHtml(g.title)}: ${completed}/${g.target_count}${suffix}`,
                  );
                } else {
                  const label = completed === 1 ? '1 entrada' : `${completed} entradas`;
                  lines.push(`• ${escapeTelegramHtml(g.title)}: ${label}`);
                }
              }
            }

            const body =
              lines.length > 0
                ? lines.join('\n')
                : 'Mes cerrado. Puedes consultar tu historial en la app.';

            const delivery = await sendModuleTelegramNotification({
              admin,
              userId,
              moduleId: 'onpace',
              moduleTag: 'OnPace',
              title: `Resumen de ${prev.monthTitle}`,
              body,
            });

            if (delivery.sent) {
              onpaceMonthlySent += 1;
            } else {
              await admin
                .from('onpace_notification_log')
                .update({
                  status:
                    delivery.reason && SKIP_REASONS.has(delivery.reason) ? 'skipped' : 'failed',
                  error_message: delivery.reason ?? 'Unknown Telegram error',
                })
                .eq('id', claimed.id);
            }
          }
        }
      }
    }

    // 5. OnTrack optional daily summary email via Brevo HTTP API (idempotent per user + local day)
    let ontrackDailyEmailsSent = 0;
    let ontrackDailyEmailsFailed = 0;

    const { data: ontrackActiveModules } = await admin
      .from('user_modules')
      .select('user_id')
      .eq('module_id', 'ontrack')
      .eq('enabled', true)
      .eq('notifications_muted', false);

    for (const modRow of ontrackActiveModules ?? []) {
      const userId = modRow.user_id as string;
      const profile = profileMap.get(userId);
      if (!profile || !profile.notificationsEnabled || !profile.ontrackDailyEmailEnabled) {
        continue;
      }

      const todayIso = getTodayInTimezone(profile.timezone);
      const localHHMM = getLocalHHMM(profile.timezone);

      if (localHHMM < profile.defaultAlertTime) {
        continue;
      }

      // Fast pre-check before atomic claim
      const { data: existingLog } = await admin
        .from('ontrack_daily_email_log')
        .select('id')
        .eq('user_id', userId)
        .eq('ref_date', todayIso)
        .maybeSingle();

      if (existingLog) {
        continue;
      }

      const { data: claimed } = await admin
        .from('ontrack_daily_email_log')
        .upsert(
          {
            user_id: userId,
            ref_date: todayIso,
            status: 'sent',
            sent_at: nowIso,
          },
          { onConflict: 'user_id,ref_date', ignoreDuplicates: true },
        )
        .select('id')
        .maybeSingle();

      if (!claimed) {
        continue;
      }

      const { data: authUserRes, error: authUserErr } = await admin.auth.admin.getUserById(userId);
      const userEmail = authUserRes?.user?.email?.trim();

      if (authUserErr || !userEmail) {
        ontrackDailyEmailsFailed += 1;
        await admin
          .from('ontrack_daily_email_log')
          .update({
            status: 'failed',
            error_message: 'Missing user email address',
          })
          .eq('id', claimed.id);
        continue;
      }

      const [itemsRes, typesRes] = await Promise.all([
        admin
          .from('ontrack_items')
          .select('id, kind, title, due_date, due_time, cadence, is_daily, status, type_id')
          .eq('user_id', userId)
          .eq('status', 'pending')
          .lte('due_date', todayIso),
        admin.from('ontrack_types').select('id, name, color').eq('user_id', userId),
      ]);

      const typesById = new Map<string, DailyDigestTypeInfo>();
      for (const t of (typesRes.data ?? []) as DailyDigestTypeInfo[]) {
        typesById.set(t.id, t);
      }

      const digest = buildOnTrackDailyDigest(
        (itemsRes.data ?? []) as DailyDigestRawItem[],
        typesById,
        todayIso,
      );

      const rendered = renderOnTrackDailyEmail({
        digest,
        defaultAlertTime: profile.defaultAlertTime,
      });

      const delivery = await sendBrevoEmail({
        toEmail: userEmail,
        toName: profile.displayName,
        subject: rendered.subject,
        htmlContent: rendered.htmlContent,
        textContent: rendered.textContent,
      });

      if (delivery.ok) {
        ontrackDailyEmailsSent += 1;
      } else {
        ontrackDailyEmailsFailed += 1;
        await admin
          .from('ontrack_daily_email_log')
          .update({
            status: 'failed',
            error_message: delivery.error ?? 'Unknown Brevo error',
          })
          .eq('id', claimed.id);
      }
    }

    // 6. OnTrack external ICS calendar subscriptions sync (every 12 hours, max 5 per run)
    let icsSynced = 0;
    let icsFailed = 0;

    const { data: ontrackEnabledUsers } = await admin
      .from('user_modules')
      .select('user_id')
      .eq('module_id', 'ontrack')
      .eq('enabled', true);

    const enabledOnTrackUserIds = (ontrackEnabledUsers ?? []).map((r) => r.user_id as string);

    if (enabledOnTrackUserIds.length > 0) {
      const twelveHoursAgoIso = new Date(Date.now() - 12 * 3_600_000).toISOString();
      const { data: dueSubs } = await admin
        .from('ontrack_calendar_subscriptions')
        .select('id, user_id, name, feed_url, type_id, default_alerts, enabled')
        .eq('enabled', true)
        .in('user_id', enabledOnTrackUserIds)
        .or(`last_synced_at.is.null,last_synced_at.lt.${twelveHoursAgoIso}`)
        .order('last_synced_at', { ascending: true, nullsFirst: true })
        .limit(5);

      for (const sub of (dueSubs ?? []) as SubscriptionRow[]) {
        const profile = profileMap.get(sub.user_id);
        const timezone = profile?.timezone ?? 'America/Costa_Rica';
        const defaultAlertTime = profile?.defaultAlertTime ?? '07:00';
        try {
          const res = await syncSubscriptionInDb({
            admin,
            subscription: sub,
            timezone,
            defaultAlertTime,
          });
          if (res.ok) {
            icsSynced += 1;
          } else {
            icsFailed += 1;
          }
        } catch {
          icsFailed += 1;
        }
      }
    }

    return jsonResponse({
      ok: true,
      timestamp: nowIso,
      profilesCount: profileMap.size,
      alertsSent,
      alertsSkipped,
      alertsFailed,
      dailyExpired,
      occurrencesAdded,
      onpaceEmptyDaySent,
      onpaceMonthlySent,
      ontrackDailyEmailsSent,
      ontrackDailyEmailsFailed,
      icsSynced,
      icsFailed,
    });
  } catch {
    return jsonResponse({ ok: false, error: 'Unexpected cron error.' }, 500);
  }
});

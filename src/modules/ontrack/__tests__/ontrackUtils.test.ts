import { type OnTrackItem, type OnTrackType } from '@/modules/ontrack/types';
import {
  addUniqueAlert,
  clampCustomAlertValue,
  computeAlertFireAt,
  formatAlertConfigEs,
  sanitizeAlertsForDueTime,
} from '@/modules/ontrack/utils/alertUtils';
import {
  buildMonthGrid,
  buildWeekDates,
  getItemsForCalendarDate,
  splitCalendarDayItems,
} from '@/modules/ontrack/utils/calendarUtils';
import {
  buildOnTrackDailyDigest,
  renderOnTrackDailyEmail,
} from '@/modules/ontrack/utils/dailyEmailUtils';
import { formatTime12hEs, getTodayIsoInTimezone } from '@/modules/ontrack/utils/dateUtils';
import {
  normalizeAndValidateFeedUrl,
  parseIcsEvents,
  planSubscriptionReconciliation,
} from '@/modules/ontrack/utils/icsUtils';
import {
  filterItemsByType,
  groupItemsForListView,
  UNTYPED_FILTER_ID,
} from '@/modules/ontrack/utils/listUtils';
import { sanitizeQuickCaptureDraft } from '@/modules/ontrack/utils/quickCaptureUtils';
import {
  buildWeeklyRRule,
  classifyCadence,
  expandOccurrences,
  extractWeeklyByDays,
  formatRRuleEs,
  getWeekdayCodeFromIsoDate,
  isDailyRule,
  isSimpleWeeklyRule,
} from '@/modules/ontrack/utils/rruleUtils';
import { formatHomeSummary } from '@/modules/ontrack/utils/summaryUtils';
import {
  escapeTelegramHtml,
  formatOnTrackTelegramNotification,
} from '@/modules/ontrack/utils/telegramFormatUtils';

function makeItem(overrides: Partial<OnTrackItem>): OnTrackItem {
  return {
    id: 'item-1',
    user_id: 'user-1',
    series_id: null,
    subscription_id: null,
    external_uid: null,
    occurrence_date: null,
    kind: 'task',
    title: 'Elemento de prueba',
    notes: null,
    type_id: null,
    due_date: '2026-12-01',
    due_time: null,
    alerts_config: [],
    cadence: 'punctual',
    is_daily: false,
    status: 'pending',
    completed_at: null,
    omitted_at: null,
    created_at: '2026-12-01T12:00:00Z',
    updated_at: '2026-12-01T12:00:00Z',
    ...overrides,
  };
}

describe('rruleUtils', () => {
  it('classifies daily and weekly as routine, and monthly/yearly/none as punctual', () => {
    expect(classifyCadence('FREQ=DAILY')).toBe('routine');
    expect(classifyCadence('FREQ=WEEKLY;BYDAY=MO,WE')).toBe('routine');
    expect(classifyCadence('FREQ=MONTHLY')).toBe('punctual');
    expect(classifyCadence('FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=-1')).toBe('punctual');
    expect(classifyCadence('FREQ=YEARLY')).toBe('punctual');
    expect(classifyCadence(null)).toBe('punctual');
  });

  it('detects daily rules accurately', () => {
    expect(isDailyRule('FREQ=DAILY')).toBe(true);
    expect(isDailyRule('FREQ=WEEKLY')).toBe(false);
    expect(isDailyRule(null)).toBe(false);
  });

  it('expands last-day-of-every-3-months rule without timezone drift', () => {
    const dates = expandOccurrences(
      'FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=-1',
      '2026-01-31',
      '2026-01-01',
      '2026-12-31',
    );
    expect(dates).toEqual(['2026-01-31', '2026-04-30', '2026-07-31', '2026-10-31']);
  });

  it('formats common rules in natural Spanish', () => {
    expect(formatRRuleEs('FREQ=DAILY')).toBe('Todos los días');
    expect(formatRRuleEs('FREQ=WEEKLY;BYDAY=TU,TH')).toBe('Cada martes y jueves');
    expect(formatRRuleEs('FREQ=WEEKLY;BYDAY=MO,WE,FR')).toBe('Cada lunes, miércoles y viernes');
    expect(formatRRuleEs('FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=-1')).toBe('Último día cada 3 meses');
    expect(formatRRuleEs('FREQ=YEARLY')).toBe('Cada año');
    expect(formatRRuleEs(null)).toBe('Sin repetición');
  });

  it('expands multi-day weekly rules without ghost occurrences when dtstart is not in BYDAY', () => {
    // 2026-12-02 is Wednesday; TU/TH rule must start on Thursday 2026-12-03, never Wednesday
    const rrule = buildWeeklyRRule(['TH', 'TU']);
    expect(rrule).toBe('FREQ=WEEKLY;BYDAY=TU,TH');
    expect(isSimpleWeeklyRule(rrule)).toBe(true);
    expect(extractWeeklyByDays(rrule)).toEqual(['TU', 'TH']);
    expect(getWeekdayCodeFromIsoDate('2026-12-02')).toBe('WE');
    expect(classifyCadence(rrule)).toBe('routine');

    const dates = expandOccurrences(rrule, '2026-12-02', '2026-12-02', '2026-12-15');
    expect(dates).toEqual(['2026-12-03', '2026-12-08', '2026-12-10', '2026-12-15']);
  });
});

describe('alertUtils & dateUtils', () => {
  it('computes day-based alerts at default 07:00 in America/Costa_Rica (UTC-6)', () => {
    const fireAt = computeAlertFireAt({
      dueDate: '2026-12-10',
      dueTime: null,
      alert: { unit: 'days', value: 3, at_time: null },
      timezone: 'America/Costa_Rica',
      defaultAlertTime: '07:00',
    });
    // 2026-12-07 07:00 UTC-6 == 2026-12-07T13:00:00.000Z
    expect(fireAt.toISOString()).toBe('2026-12-07T13:00:00.000Z');
  });

  it('computes minute-based alerts relative to exact due_time', () => {
    const fireAt = computeAlertFireAt({
      dueDate: '2026-12-10',
      dueTime: '15:30:00',
      alert: { unit: 'minutes', value: 45, at_time: null },
      timezone: 'America/Costa_Rica',
      defaultAlertTime: '07:00',
    });
    // 14:45 UTC-6 == 20:45Z
    expect(fireAt.toISOString()).toBe('2026-12-10T20:45:00.000Z');
  });

  it('formats 12-hour Spanish times and alert labels', () => {
    expect(formatTime12hEs('07:00:00')).toBe('7:00 a. m.');
    expect(formatTime12hEs('15:30')).toBe('3:30 p. m.');
    expect(formatAlertConfigEs({ unit: 'days', value: 0, at_time: null }, '07:00')).toBe(
      'El mismo día · 7:00 a. m.',
    );
    expect(formatAlertConfigEs({ unit: 'days', value: 1, at_time: '14:00' }, '07:00')).toBe(
      '1 día antes · 2:00 p. m.',
    );
    expect(formatAlertConfigEs({ unit: 'hours', value: 2, at_time: null })).toBe('2 horas antes');
  });

  it('computes custom at_time on day-based alerts and excludes hour/minute alerts when dueTime is null', () => {
    const customFireAt = computeAlertFireAt({
      dueDate: '2026-12-10',
      dueTime: null,
      alert: { unit: 'days', value: 1, at_time: '14:00' },
      timezone: 'America/Costa_Rica',
      defaultAlertTime: '07:00',
    });
    // 2026-12-09 14:00 UTC-6 == 2026-12-09T20:00:00.000Z
    expect(customFireAt.toISOString()).toBe('2026-12-09T20:00:00.000Z');

    const mixedAlerts = [
      { unit: 'days' as const, value: 1, at_time: '14:00' },
      { unit: 'days' as const, value: 0, at_time: null },
      { unit: 'hours' as const, value: 1, at_time: null },
      { unit: 'minutes' as const, value: 30, at_time: null },
    ];

    expect(sanitizeAlertsForDueTime(mixedAlerts, null)).toEqual([
      { unit: 'days', value: 1, at_time: '14:00' },
      { unit: 'days', value: 0, at_time: null },
    ]);

    expect(sanitizeAlertsForDueTime(mixedAlerts, '15:30')).toEqual(mixedAlerts);
  });

  it('computes, formats, clamps, deduplicates, and sanitizes custom relative alerts', () => {
    // 45 min before 15:30 UTC-6 => 14:45 UTC-6 == 20:45Z
    expect(
      computeAlertFireAt({
        dueDate: '2026-12-10',
        dueTime: '15:30',
        alert: { unit: 'minutes', value: 45, at_time: null },
        timezone: 'America/Costa_Rica',
        defaultAlertTime: '07:00',
      }).toISOString(),
    ).toBe('2026-12-10T20:45:00.000Z');

    // 4 hours before 18:00 UTC-6 => 14:00 UTC-6 == 20:00Z
    expect(
      computeAlertFireAt({
        dueDate: '2026-12-10',
        dueTime: '18:00',
        alert: { unit: 'hours', value: 4, at_time: null },
        timezone: 'America/Costa_Rica',
        defaultAlertTime: '07:00',
      }).toISOString(),
    ).toBe('2026-12-10T20:00:00.000Z');

    // 5 days before 2026-12-10 at standard 07:00 UTC-6 => 2026-12-05T13:00:00.000Z
    expect(
      computeAlertFireAt({
        dueDate: '2026-12-10',
        dueTime: null,
        alert: { unit: 'days', value: 5, at_time: null },
        timezone: 'America/Costa_Rica',
        defaultAlertTime: '07:00',
      }).toISOString(),
    ).toBe('2026-12-05T13:00:00.000Z');

    // 5 days before 2026-12-10 at custom 14:00 UTC-6 => 2026-12-05T20:00:00.000Z
    expect(
      computeAlertFireAt({
        dueDate: '2026-12-10',
        dueTime: null,
        alert: { unit: 'days', value: 5, at_time: '14:00' },
        timezone: 'America/Costa_Rica',
        defaultAlertTime: '07:00',
      }).toISOString(),
    ).toBe('2026-12-05T20:00:00.000Z');

    // Singular/plural Spanish formatting
    expect(formatAlertConfigEs({ unit: 'minutes', value: 1, at_time: null })).toBe('1 min antes');
    expect(formatAlertConfigEs({ unit: 'minutes', value: 45, at_time: null })).toBe('45 min antes');
    expect(formatAlertConfigEs({ unit: 'hours', value: 1, at_time: null })).toBe('1 hora antes');
    expect(formatAlertConfigEs({ unit: 'hours', value: 4, at_time: null })).toBe('4 horas antes');
    expect(formatAlertConfigEs({ unit: 'days', value: 5, at_time: null }, '07:00')).toBe(
      '5 días antes · 7:00 a. m.',
    );
    expect(formatAlertConfigEs({ unit: 'days', value: 5, at_time: '14:00' }, '07:00')).toBe(
      '5 días antes · 2:00 p. m.',
    );

    // Clamping by unit (minutes 1..59, hours 1..23, days 1..99)
    expect(clampCustomAlertValue(0, 'minutes')).toBe(1);
    expect(clampCustomAlertValue(75, 'minutes')).toBe(59);
    expect(clampCustomAlertValue(45, 'hours')).toBe(23);
    expect(clampCustomAlertValue(20, 'minutes')).toBe(20);
    expect(clampCustomAlertValue(120, 'days')).toBe(99);
    expect(clampCustomAlertValue(-3, 'days')).toBe(1);

    // Deduplication across presets and custom alerts (even when existing day alert has custom at_time)
    const existing = [
      { unit: 'days' as const, value: 3, at_time: '14:00' },
      { unit: 'hours' as const, value: 4, at_time: null },
    ];
    expect(addUniqueAlert(existing, { unit: 'days', value: 3, at_time: null })).toEqual(existing);
    expect(addUniqueAlert(existing, { unit: 'days', value: 5, at_time: null })).toHaveLength(3);

    // Sanitization drops custom minutes/hours alerts when dueTime is null
    const customMixed = [
      { unit: 'minutes' as const, value: 45, at_time: null },
      { unit: 'hours' as const, value: 4, at_time: null },
      { unit: 'days' as const, value: 5, at_time: '14:00' },
    ];
    expect(sanitizeAlertsForDueTime(customMixed, null)).toEqual([
      { unit: 'days', value: 5, at_time: '14:00' },
    ]);
  });

  it('resolves today civil date in Costa Rica timezone', () => {
    // 2026-12-02T02:00:00Z is still 2026-12-01 20:00 in Costa Rica (UTC-6)
    expect(getTodayIsoInTimezone('America/Costa_Rica', new Date('2026-12-02T02:00:00Z'))).toBe(
      '2026-12-01',
    );
  });
});

describe('listUtils', () => {
  it('groups into 5 hierarchical sections and auto-excludes expired daily tasks', () => {
    const items: OnTrackItem[] = [
      makeItem({ id: 'daily-old', due_date: '2026-11-30', is_daily: true, cadence: 'routine' }),
      makeItem({ id: 'overdue-1', due_date: '2026-11-29', title: 'Pagar luz' }),
      makeItem({
        id: 'today-routine',
        due_date: '2026-12-01',
        cadence: 'routine',
        title: 'Leer 20 min',
      }),
      makeItem({
        id: 'today-punctual',
        due_date: '2026-12-01',
        cadence: 'punctual',
        title: 'Entregar informe',
      }),
      makeItem({
        id: 'today-timed',
        due_date: '2026-12-01',
        due_time: '09:00',
        kind: 'event',
        title: 'Cita médica',
      }),
      makeItem({ id: 'upcoming-near', due_date: '2026-12-05', title: 'Cumpleaños' }),
      makeItem({ id: 'upcoming-far', due_date: '2026-12-20', title: 'Viaje' }),
      makeItem({ id: 'no-date', due_date: null, title: 'Ordenar escritorio' }),
      makeItem({
        id: 'done-1',
        status: 'completed',
        completed_at: '2026-12-01T14:00:00Z',
        title: 'Hecha reciente',
      }),
      makeItem({
        id: 'omitted-1',
        status: 'omitted',
        omitted_at: '2026-12-01T10:00:00Z',
        title: 'Omitida antes',
      }),
    ];

    const grouped = groupItemsForListView(items, '2026-12-01');

    expect(grouped.overdue.map((i) => i.id)).toEqual(['overdue-1']);
    expect(grouped.today.map((i) => i.id)).toEqual([
      'today-timed',
      'today-punctual',
      'today-routine',
    ]);
    expect(grouped.upcomingDays.map((g) => g.date)).toEqual(['2026-12-05']);
    expect(grouped.beyondUpcomingCount).toBe(1);
    expect(grouped.noDate.map((i) => i.id)).toEqual(['no-date']);
    expect(grouped.finished.map((i) => i.id)).toEqual(['done-1', 'omitted-1']);
  });

  it('deduplicates recurring series in Hoy/Próximos to only the nearest pending occurrence', () => {
    const seriesItems: OnTrackItem[] = [
      // Overdue instance of weekly series must stay in overdue
      makeItem({
        id: 'weekly-overdue',
        series_id: 'series-weekly',
        due_date: '2026-11-28',
        cadence: 'routine',
        title: 'Gym',
      }),
      // Three future/current pending occurrences of the same weekly series
      makeItem({
        id: 'weekly-today',
        series_id: 'series-weekly',
        due_date: '2026-12-01',
        cadence: 'routine',
        title: 'Gym',
      }),
      makeItem({
        id: 'weekly-thu',
        series_id: 'series-weekly',
        due_date: '2026-12-03',
        cadence: 'routine',
        title: 'Gym',
      }),
      makeItem({
        id: 'weekly-far',
        series_id: 'series-weekly',
        due_date: '2026-12-15',
        cadence: 'routine',
        title: 'Gym',
      }),
      // Daily series with multiple future occurrences
      makeItem({
        id: 'daily-1',
        series_id: 'series-daily',
        due_date: '2026-12-02',
        is_daily: true,
        cadence: 'routine',
        title: 'Tomar agua',
      }),
      makeItem({
        id: 'daily-2',
        series_id: 'series-daily',
        due_date: '2026-12-03',
        is_daily: true,
        cadence: 'routine',
        title: 'Tomar agua',
      }),
      makeItem({
        id: 'daily-far',
        series_id: 'series-daily',
        due_date: '2026-12-20',
        is_daily: true,
        cadence: 'routine',
        title: 'Tomar agua',
      }),
    ];

    const grouped = groupItemsForListView(seriesItems, '2026-12-01', { showAllUpcoming: true });
    expect(grouped.overdue.map((i) => i.id)).toEqual(['weekly-overdue']);
    expect(grouped.today.map((i) => i.id)).toEqual(['weekly-today']);
    // Daily future occurrences (due_date > todayIso) are hidden from Próximos and beyondUpcoming
    expect(grouped.upcomingDays).toEqual([]);
    expect(grouped.beyondUpcomingCount).toBe(0);

    // Completing weekly-today reveals only weekly-thu as the next pending occurrence
    const afterCompleting = seriesItems.map((item) =>
      item.id === 'weekly-today'
        ? { ...item, status: 'completed' as const, completed_at: '2026-12-01T18:00:00Z' }
        : item,
    );
    const groupedAfter = groupItemsForListView(afterCompleting, '2026-12-01', {
      showAllUpcoming: true,
    });
    expect(groupedAfter.today).toEqual([]);
    expect(groupedAfter.upcomingDays.flatMap((g) => g.items.map((i) => i.id))).toEqual([
      'weekly-thu',
    ]);
    expect(groupedAfter.finished.map((i) => i.id)).toEqual(['weekly-today']);
  });

  it('shows daily tasks in Hoy while pending, and hides tomorrow occurrence once completed or omitted', () => {
    const dailyItems: OnTrackItem[] = [
      makeItem({
        id: 'daily-today',
        series_id: 'series-daily',
        due_date: '2026-12-01',
        is_daily: true,
        cadence: 'routine',
        title: 'Tomar agua',
      }),
      makeItem({
        id: 'daily-tomorrow',
        series_id: 'series-daily',
        due_date: '2026-12-02',
        is_daily: true,
        cadence: 'routine',
        title: 'Tomar agua',
      }),
      makeItem({
        id: 'daily-far',
        series_id: 'series-daily',
        due_date: '2026-12-20',
        is_daily: true,
        cadence: 'routine',
        title: 'Tomar agua',
      }),
    ];

    const pendingToday = groupItemsForListView(dailyItems, '2026-12-01');
    expect(pendingToday.today.map((i) => i.id)).toEqual(['daily-today']);
    expect(pendingToday.upcomingDays).toEqual([]);
    expect(pendingToday.beyondUpcomingCount).toBe(0);

    const completedToday = dailyItems.map((item) =>
      item.id === 'daily-today'
        ? { ...item, status: 'completed' as const, completed_at: '2026-12-01T15:00:00Z' }
        : item,
    );
    const afterDone = groupItemsForListView(completedToday, '2026-12-01', {
      showAllUpcoming: true,
    });
    expect(afterDone.today).toEqual([]);
    expect(afterDone.upcomingDays).toEqual([]);
    expect(afterDone.beyondUpcomingCount).toBe(0);
    expect(afterDone.finished.map((i) => i.id)).toEqual(['daily-today']);

    // Crossing midnight into 2026-12-02 brings daily-tomorrow into Hoy automatically
    const nextDay = groupItemsForListView(completedToday, '2026-12-02');
    expect(nextDay.today.map((i) => i.id)).toEqual(['daily-tomorrow']);
    expect(nextDay.upcomingDays).toEqual([]);
    expect(nextDay.beyondUpcomingCount).toBe(0);
  });

  it('filters items by one or multiple Type IDs including Sin tipo', () => {
    const items: OnTrackItem[] = [
      makeItem({ id: 'a', type_id: 't-pagos', title: 'Pagar luz' }),
      makeItem({ id: 'b', type_id: 't-futbol', title: 'Barcelona vs Celta' }),
      makeItem({ id: 'c', type_id: null, title: 'Sin categoría' }),
    ];

    // Empty selection returns original array reference unchanged
    expect(filterItemsByType(items, [])).toBe(items);
    // Single type
    expect(filterItemsByType(items, ['t-futbol']).map((i) => i.id)).toEqual(['b']);
    // Multiple types
    expect(filterItemsByType(items, ['t-pagos', 't-futbol']).map((i) => i.id)).toEqual(['a', 'b']);
    // Untyped only
    expect(filterItemsByType(items, [UNTYPED_FILTER_ID]).map((i) => i.id)).toEqual(['c']);
    // Type + Untyped
    expect(filterItemsByType(items, ['t-pagos', UNTYPED_FILTER_ID]).map((i) => i.id)).toEqual([
      'a',
      'c',
    ]);
  });
});

describe('calendarUtils', () => {
  it('builds a Monday-Sunday week and month grid with max 3 dots + overflow', () => {
    const week = buildWeekDates('2026-12-03'); // Thursday
    expect(week[0]).toBe('2026-11-30'); // Monday
    expect(week[6]).toBe('2026-12-06'); // Sunday

    const types = new Map<string, OnTrackType>([
      [
        't1',
        {
          id: 't1',
          user_id: 'u1',
          name: 'Pagos',
          color: 'azul',
          default_rrule: null,
          default_time: null,
          default_alerts: [],
          archived_at: null,
          created_at: '',
          updated_at: '',
        },
      ],
    ]);

    const items = [1, 2, 3, 4].map((n) =>
      makeItem({ id: `i-${n}`, due_date: '2026-12-10', type_id: 't1' }),
    );
    const grid = buildMonthGrid(2026, 11, items, types, '2026-12-12');
    const dec10 = grid.find((c) => c.isoDate === '2026-12-10');

    expect(dec10?.dotColors).toEqual(['azul', 'azul', 'azul']);
    expect(dec10?.overflowCount).toBe(1);
    expect(dec10?.hasOverdue).toBe(true);
  });

  it('excludes routine tasks from Calendar, omits routine events from month dots, and shows routine events in day detail and week view', () => {
    const types = new Map<string, OnTrackType>([
      [
        't-pagos',
        {
          id: 't-pagos',
          user_id: 'u1',
          name: 'Pagos',
          color: 'azul',
          default_rrule: null,
          default_time: null,
          default_alerts: [],
          archived_at: null,
          created_at: '',
          updated_at: '',
        },
      ],
      [
        't-clases',
        {
          id: 't-clases',
          user_id: 'u1',
          name: 'Clases',
          color: 'naranja',
          default_rrule: null,
          default_time: null,
          default_alerts: [],
          archived_at: null,
          created_at: '',
          updated_at: '',
        },
      ],
    ]);

    const items: OnTrackItem[] = [
      // Routine tasks (daily and weekly) must be excluded everywhere in Calendar
      makeItem({
        id: 'daily-task',
        kind: 'task',
        cadence: 'routine',
        is_daily: true,
        due_date: '2026-12-08',
        title: 'Tomar agua',
      }),
      makeItem({
        id: 'weekly-task',
        kind: 'task',
        cadence: 'routine',
        is_daily: false,
        due_date: '2026-12-08',
        title: 'Regar plantas',
      }),
      // Weekly routine event: no dot in Mes, visible in day detail and Semana
      makeItem({
        id: 'weekly-event',
        kind: 'event',
        cadence: 'routine',
        is_daily: false,
        due_date: '2026-12-08',
        due_time: '18:00',
        type_id: 't-clases',
        title: 'Clase semanal',
      }),
      // Punctual items on another day: draw dots and overdue markers as usual
      makeItem({
        id: 'punctual-task',
        kind: 'task',
        cadence: 'punctual',
        due_date: '2026-12-09',
        type_id: 't-pagos',
        title: 'Pagar alquiler',
      }),
      makeItem({
        id: 'punctual-event',
        kind: 'event',
        cadence: 'punctual',
        due_date: '2026-12-09',
        due_time: '10:00',
        type_id: 't-clases',
        title: 'Cita médica',
      }),
    ];

    const grid = buildMonthGrid(2026, 11, items, types, '2026-12-10');
    const dec08 = grid.find((c) => c.isoDate === '2026-12-08');
    const dec09 = grid.find((c) => c.isoDate === '2026-12-09');

    // Dec 8 has daily task (excluded), weekly routine task (no dot), and weekly routine event (no dot)
    expect(dec08?.dotColors).toEqual([]);
    expect(dec08?.overflowCount).toBe(0);
    expect(dec08?.hasOverdue).toBe(false);
    expect(dec08?.itemCount).toBe(2);

    // Day detail / Week view for Dec 8 excludes daily tasks, shows weekly event first and weekly routine task below
    const dec08Detail = getItemsForCalendarDate(items, '2026-12-08', '2026-12-10');
    expect(dec08Detail.map((i) => i.id)).toEqual(['weekly-event', 'weekly-task']);
    const dec08Split = splitCalendarDayItems(dec08Detail);
    expect(dec08Split.primary.map((i) => i.id)).toEqual(['weekly-event']);
    expect(dec08Split.routines.map((i) => i.id)).toEqual(['weekly-task']);

    // Dec 9 punctual task + punctual event draw both dots and flag overdue task
    expect(dec09?.dotColors).toEqual(['azul', 'naranja']);
    expect(dec09?.overflowCount).toBe(0);
    expect(dec09?.hasOverdue).toBe(true);

    const dec09Detail = getItemsForCalendarDate(items, '2026-12-09', '2026-12-10');
    expect(dec09Detail.map((i) => i.id)).toEqual(['punctual-event', 'punctual-task']);
  });
});

describe('summaryUtils', () => {
  it('prioritizes overdue in error tone, then today tasks/events, then Al día', () => {
    expect(
      formatHomeSummary({ overdue_count: 2, today_tasks_count: 2, today_events_count: 1 }),
    ).toEqual({
      text: '2 atrasadas · 3 para hoy',
      tone: 'error',
    });

    expect(
      formatHomeSummary({ overdue_count: 0, today_tasks_count: 3, today_events_count: 1 }),
    ).toEqual({
      text: '3 tareas hoy · 1 evento',
      tone: 'default',
    });

    expect(
      formatHomeSummary({ overdue_count: 0, today_tasks_count: 0, today_events_count: 1 }),
    ).toEqual({
      text: '1 evento hoy',
      tone: 'default',
    });

    expect(
      formatHomeSummary({ overdue_count: 0, today_tasks_count: 0, today_events_count: 0 }),
    ).toEqual({
      text: 'Al día',
      tone: 'muted',
    });
  });
});

describe('dailyEmailUtils', () => {
  const typesById = new Map([
    ['t-pagos', { id: 't-pagos', name: 'Pagos', color: 'azul' as const }],
    ['t-personal', { id: 't-personal', name: 'Personal', color: 'violeta' as const }],
  ]);

  it('excludes daily tasks, separates weekly routine tasks into their own section, and renders branded HTML', () => {
    const items = [
      makeItem({
        id: 'past-event',
        kind: 'event',
        due_date: '2026-12-03',
        title: 'Evento pasado que no debe salir',
      }),
      makeItem({
        id: 'overdue-daily',
        kind: 'task',
        due_date: '2026-12-03',
        is_daily: true,
        cadence: 'routine',
        title: 'Diaria vencida',
      }),
      makeItem({
        id: 'today-daily',
        kind: 'task',
        due_date: '2026-12-04',
        is_daily: true,
        cadence: 'routine',
        type_id: 't-personal',
        title: 'Tarea diaria que no debe salir en correo',
      }),
      makeItem({
        id: 'overdue-task',
        kind: 'task',
        due_date: '2026-12-02',
        type_id: 't-pagos',
        title: 'Pagar internet',
      }),
      makeItem({
        id: 'today-routine',
        kind: 'task',
        due_date: '2026-12-04',
        is_daily: false,
        cadence: 'routine',
        type_id: 't-personal',
        title: 'Ordenar escritorio',
      }),
      makeItem({
        id: 'today-punctual',
        kind: 'task',
        due_date: '2026-12-04',
        cadence: 'punctual',
        type_id: 't-pagos',
        title: 'Enviar factura',
      }),
      makeItem({
        id: 'today-event-timed',
        kind: 'event',
        due_date: '2026-12-04',
        due_time: '09:30',
        cadence: 'punctual',
        type_id: 't-personal',
        title: 'Cita médica',
      }),
    ];

    const digest = buildOnTrackDailyDigest(items, typesById, '2026-12-04');
    expect(digest.isEmpty).toBe(false);
    expect(digest.overdue.map((i) => i.id)).toEqual(['overdue-task']);
    expect(digest.today.map((i) => i.id)).toEqual(['today-event-timed', 'today-punctual']);
    expect(digest.todayRoutines.map((i) => i.id)).toEqual(['today-routine']);

    const rendered = renderOnTrackDailyEmail({ digest, defaultAlertTime: '07:00' });
    expect(rendered.subject).toContain('4 pendientes para hoy');
    expect(rendered.htmlContent).toContain('#1F4A35');
    expect(rendered.htmlContent).toContain('#2F6DB5'); // azul strong
    expect(rendered.htmlContent).toContain('#D1B9DE'); // violeta muted for routine
    expect(rendered.htmlContent).toContain('Pagar internet');
    expect(rendered.htmlContent).toContain('Cita médica');
    expect(rendered.htmlContent).toContain('Rutinas de hoy (1)');
    expect(rendered.htmlContent).toContain('Ordenar escritorio');
    expect(rendered.htmlContent).not.toContain('Evento pasado que no debe salir');
    expect(rendered.htmlContent).not.toContain('Tarea diaria que no debe salir en correo');
    expect(rendered.textContent).toContain('ATRASADAS (1)');
    expect(rendered.textContent).toContain('PARA HOY (2)');
    expect(rendered.textContent).toContain('RUTINAS DE HOY (1)');
    expect(rendered.textContent).not.toContain('Tarea diaria que no debe salir en correo');
  });

  it('treats a day with only daily tasks as an empty calm digest', () => {
    const onlyDaily = [
      makeItem({
        id: 'daily-only',
        kind: 'task',
        due_date: '2026-12-04',
        is_daily: true,
        cadence: 'routine',
        title: 'Tomar agua',
      }),
    ];

    const digest = buildOnTrackDailyDigest(onlyDaily, typesById, '2026-12-04');
    expect(digest.isEmpty).toBe(true);
    expect(digest.today).toEqual([]);
    expect(digest.todayRoutines).toEqual([]);
  });

  it('renders a calm empty-day email when there are no overdue or today items', () => {
    const digest = buildOnTrackDailyDigest([], typesById, '2026-12-04');
    expect(digest.isEmpty).toBe(true);

    const rendered = renderOnTrackDailyEmail({ digest, defaultAlertTime: '07:00' });
    expect(rendered.subject).toContain('Estás al día');
    expect(rendered.htmlContent).toContain('De momento no hay nada programado para hoy.');
    expect(rendered.htmlContent).toContain('Estás al día.');
    expect(rendered.textContent).toContain(
      'De momento no hay nada programado para hoy. Estás al día.',
    );
  });
});

describe('icsUtils', () => {
  it('normalizes webcal:// to https:// and rejects non-https or local/private SSRF hosts', () => {
    expect(
      normalizeAndValidateFeedUrl('webcal://pub.fotmob.com/prod/pub/api/v2/calendar/8634.ics'),
    ).toEqual({
      url: 'https://pub.fotmob.com/prod/pub/api/v2/calendar/8634.ics',
      error: null,
    });
    expect(normalizeAndValidateFeedUrl('https://example.com/calendar.ics')).toEqual({
      url: 'https://example.com/calendar.ics',
      error: null,
    });

    expect(normalizeAndValidateFeedUrl('http://example.com/calendar.ics').url).toBeNull();
    expect(normalizeAndValidateFeedUrl('https://localhost/feed.ics').url).toBeNull();
    expect(normalizeAndValidateFeedUrl('https://127.0.0.1/feed.ics').url).toBeNull();
    expect(normalizeAndValidateFeedUrl('https://192.168.1.10/feed.ics').url).toBeNull();
    expect(normalizeAndValidateFeedUrl('https://10.0.0.5/feed.ics').url).toBeNull();
  });

  it('parses FotMob-style .ics with UTC conversion, folded lines, URL, VALUE=DATE, CANCELLED, and ignores nested VALARM blocks', () => {
    const sampleIcs = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//FOTMOB//FOTMOB 1.0//EN',
      'BEGIN:VEVENT',
      'UID:5868154-8634@fotmob.com',
      'DTSTART:20261205T200000Z',
      'SUMMARY:⚽️ Barcelona - Celta Vigo',
      'LOCATION:Estadi Olímpic Lluís Companys\\, ',
      ' Barcelona',
      'DESCRIPTION:LaLiga\\nPartido de jornada 16',
      'URL:https://www.fotmob.com/match/5868154',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'TRIGGER:-PT15M',
      'SUMMARY:VALARM SHOULD BE IGNORED',
      'DESCRIPTION:VALARM DESCRIPTION SHOULD BE IGNORED',
      'END:VALARM',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:holiday-2026-12-25@cal',
      'DTSTART;VALUE=DATE:20261225',
      'SUMMARY:Navidad',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:cancelled-match@fotmob.com',
      'DTSTART:20261210T180000Z',
      'SUMMARY:Partido cancelado',
      'STATUS:CANCELLED',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const parsed = parseIcsEvents(sampleIcs, 'America/Costa_Rica', '2026-12-04', '2027-03-04');

    expect(parsed).toHaveLength(3);

    const match = parsed.find((e) => e.externalUid === '5868154-8634@fotmob.com');
    expect(match).toBeDefined();
    // 2026-12-05T20:00:00Z in America/Costa_Rica (UTC-6) => 2026-12-05 14:00
    expect(match?.dueDate).toBe('2026-12-05');
    expect(match?.dueTime).toBe('14:00');
    expect(match?.title).toBe('⚽️ Barcelona - Celta Vigo');
    expect(match?.cancelled).toBe(false);
    expect(match?.notes).toContain('Estadi Olímpic Lluís Companys, Barcelona');
    expect(match?.notes).toContain('LaLiga\nPartido de jornada 16');
    expect(match?.notes).toContain('https://www.fotmob.com/match/5868154');
    // VALARM fields must never overwrite VEVENT fields
    expect(match?.title).not.toContain('VALARM');
    expect(match?.notes).not.toContain('VALARM');

    const holiday = parsed.find((e) => e.externalUid === 'holiday-2026-12-25@cal');
    expect(holiday).toEqual({
      externalUid: 'holiday-2026-12-25@cal',
      title: 'Navidad',
      dueDate: '2026-12-25',
      dueTime: null,
      notes: null,
      cancelled: false,
    });

    const cancelled = parsed.find((e) => e.externalUid === 'cancelled-match@fotmob.com');
    expect(cancelled?.cancelled).toBe(true);
  });

  it('reconciles future events by UID (insert/update/delete) without modifying past history', () => {
    const existing = [
      // Past event not present in future feed window: must NEVER be deleted or updated
      {
        id: 'past-1',
        external_uid: 'match-past@fotmob.com',
        title: 'Barcelona - Atlético (2-1)',
        due_date: '2026-12-01',
        due_time: '14:00:00',
        notes: 'LaLiga',
        type_id: 't-sports',
      },
      // Future event unchanged
      {
        id: 'same-1',
        external_uid: 'match-same@fotmob.com',
        title: 'Barcelona - Celta',
        due_date: '2026-12-05',
        due_time: '14:00:00',
        notes: 'LaLiga',
        type_id: 't-sports',
      },
      // Future event rescheduled in feed
      {
        id: 'moved-1',
        external_uid: 'match-moved@fotmob.com',
        title: 'Barcelona - City',
        due_date: '2026-12-10',
        due_time: '14:00:00',
        notes: 'UCL',
        type_id: 't-sports',
      },
      // Future event removed/cancelled in feed
      {
        id: 'removed-1',
        external_uid: 'match-cancelled@fotmob.com',
        title: 'Amistoso',
        due_date: '2026-12-15',
        due_time: '12:00:00',
        notes: null,
        type_id: 't-sports',
      },
    ];

    const parsedEvents = [
      {
        externalUid: 'match-same@fotmob.com',
        title: 'Barcelona - Celta',
        dueDate: '2026-12-05',
        dueTime: '14:00',
        notes: 'LaLiga',
        cancelled: false,
      },
      {
        externalUid: 'match-moved@fotmob.com',
        title: 'Barcelona - City',
        dueDate: '2026-12-11',
        dueTime: '15:00',
        notes: 'UCL',
        cancelled: false,
      },
      {
        externalUid: 'match-cancelled@fotmob.com',
        title: 'Amistoso',
        dueDate: '2026-12-15',
        dueTime: '12:00',
        notes: null,
        cancelled: true,
      },
      {
        externalUid: 'match-new@fotmob.com',
        title: 'Barcelona - Sevilla',
        dueDate: '2026-12-20',
        dueTime: '13:00',
        notes: 'LaLiga',
        cancelled: false,
      },
    ];

    const plan = planSubscriptionReconciliation({
      existingItems: existing,
      parsedEvents,
      todayIso: '2026-12-04',
      subscriptionTypeId: 't-sports',
    });

    expect(plan.toInsert.map((e) => e.externalUid)).toEqual(['match-new@fotmob.com']);
    expect(plan.toUpdate.map((u) => u.existingId)).toEqual(['moved-1']);
    expect(plan.toDeleteIds).toEqual(['removed-1']);
    expect(plan.unchangedCount).toBe(1);
  });
});

describe('telegramFormatUtils', () => {
  it('formats Today (timed and all-day), Tomorrow, and another date without repeating Today/Tomorrow calendar date', () => {
    const todayTimed = formatOnTrackTelegramNotification({
      kind: 'task',
      title: 'Pagar electricidad',
      dueDate: '2026-12-06',
      dueTime: '20:00:00',
      todayIso: '2026-12-06',
      typeName: 'Pagos',
    });
    expect(todayTimed.html).toBe(
      '<b>Pagar electricidad</b>\n<blockquote>Hoy · 8:00 p. m.\nTipo: Pagos</blockquote>\n<b>[OnTrack]</b>',
    );
    expect(todayTimed.html).not.toContain('6 dic');
    expect(todayTimed.plainText).not.toContain('<b>');
    expect(todayTimed.plainText).not.toContain('<blockquote>');

    const todayAllDay = formatOnTrackTelegramNotification({
      kind: 'task',
      title: 'Revisar presupuesto',
      dueDate: '2026-12-06',
      dueTime: null,
      todayIso: '2026-12-06',
    });
    expect(todayAllDay.html).toBe(
      '<b>Revisar presupuesto</b>\n<blockquote>Hoy · Todo el día</blockquote>\n<b>[OnTrack]</b>',
    );

    const tomorrowTask = formatOnTrackTelegramNotification({
      kind: 'task',
      title: 'Enviar reporte',
      dueDate: '2026-12-07',
      dueTime: '09:30',
      todayIso: '2026-12-06',
    });
    expect(tomorrowTask.html).toContain('<blockquote>Mañana · 9:30 a. m.</blockquote>');
    expect(tomorrowTask.html).not.toContain('7 dic');

    const futureDate = formatOnTrackTelegramNotification({
      kind: 'task',
      title: 'Renovar licencia',
      dueDate: '2026-12-15',
      dueTime: null,
      todayIso: '2026-12-06',
    });
    expect(futureDate.html).toContain('<blockquote>mar 15 dic · Todo el día</blockquote>');
  });

  it('formats overdue tasks with Atrasada header and Vencía moment, and events with Evento header', () => {
    const overdueYesterday = formatOnTrackTelegramNotification({
      kind: 'task',
      title: 'Subir factura',
      dueDate: '2026-12-05',
      dueTime: '14:00',
      todayIso: '2026-12-06',
      typeName: 'Pagos',
    });
    expect(overdueYesterday.html).toBe(
      '<b>Subir factura</b>\n<blockquote>Vencía: Ayer · 2:00 p. m.\nTipo: Pagos</blockquote>\n<b>[OnTrack]</b> · <b>Atrasada</b>',
    );

    const eventWithSub = formatOnTrackTelegramNotification({
      kind: 'event',
      title: '⚽️ Barcelona - Celta Vigo',
      dueDate: '2026-12-06',
      dueTime: '14:00:00',
      todayIso: '2026-12-06',
      typeName: 'Fútbol',
      subscriptionName: 'Barcelona',
      notes: 'LaLiga\nhttps://www.fotmob.com/match/5868154',
    });
    expect(eventWithSub.html).toBe(
      '<b>⚽️ Barcelona - Celta Vigo</b>\n<blockquote>Hoy · 2:00 p. m.\nTipo: Fútbol · Barcelona\nLaLiga\n<a href="https://www.fotmob.com/match/5868154">Abrir enlace</a></blockquote>\n<b>[OnTrack]</b> · <b>Evento</b>',
    );
  });

  it('escapes HTML special characters including quotes in titles, notes, types, and URLs', () => {
    expect(escapeTelegramHtml('<script>&"test"</script>')).toBe(
      '&lt;script&gt;&amp;&quot;test&quot;&lt;/script&gt;',
    );

    const tricky = formatOnTrackTelegramNotification({
      kind: 'task',
      title: 'Revisar <A & B> "urgente"',
      dueDate: '2026-12-06',
      dueTime: null,
      todayIso: '2026-12-06',
      typeName: 'I+D & "QA"',
      notes: 'Ver detalles <aquí> en https://example.com/doc?a=1&b=2.',
    });

    expect(tricky.html).toContain('<b>Revisar &lt;A &amp; B&gt; &quot;urgente&quot;</b>');
    expect(tricky.html).toContain('Tipo: I+D &amp; &quot;QA&quot;');
    expect(tricky.html).toContain('Ver detalles &lt;aquí&gt; en');
    expect(tricky.html).toContain('<a href="https://example.com/doc?a=1&amp;b=2">Abrir enlace</a>');
    expect(tricky.plainText).toContain('Enlace: https://example.com/doc?a=1&b=2');
  });
});

describe('OnTrack quickCaptureUtils', () => {
  const activeTypes: OnTrackType[] = [
    {
      id: 'type-pagos',
      user_id: 'user-1',
      name: 'Pagos',
      color: 'azul',
      default_rrule: 'FREQ=MONTHLY',
      default_time: null,
      default_alerts: [
        { unit: 'days', value: 3, at_time: null },
        { unit: 'days', value: 0, at_time: null },
      ],
      archived_at: null,
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-01T00:00:00Z',
    },
    {
      id: 'type-archived',
      user_id: 'user-1',
      name: 'Antiguo',
      color: 'naranja',
      default_rrule: null,
      default_time: null,
      default_alerts: [],
      archived_at: '2026-12-05T00:00:00Z',
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-05T00:00:00Z',
    },
  ];

  it('sanitizes a complete AI payload and preserves explicit alerts and RRULE', () => {
    const draft = sanitizeQuickCaptureDraft(
      {
        kind: 'task',
        title: '  Pedido   Coca-Cola  ',
        due_date: '2026-12-24',
        due_time: '08:00:00',
        type_id: 'type-pagos',
        rrule: 'RRULE:FREQ=WEEKLY;BYDAY=TH',
        alerts: [
          { unit: 'minutes', value: 30, at_time: null },
          { unit: 'minutes', value: 30, at_time: null },
          { unit: 'days', value: 0, at_time: '07:00' },
        ],
        notes: 'Pedir 2 cajas grandes',
        transcript: 'Necesito que me registres hacer el pedido de la coca mañana a las 8',
      },
      { activeTypes, todayIso: '2026-12-23' },
    );

    expect(draft).toEqual({
      kind: 'task',
      title: 'Pedido Coca-Cola',
      dueDate: '2026-12-24',
      dueTime: '08:00',
      typeId: 'type-pagos',
      rrule: 'FREQ=WEEKLY;BYDAY=TH',
      alertsConfig: [
        { unit: 'minutes', value: 30, at_time: null },
        { unit: 'days', value: 0, at_time: '07:00' },
      ],
      notes: 'Pedir 2 cajas grandes',
      transcript: 'Necesito que me registres hacer el pedido de la coca mañana a las 8',
    });
  });

  it('enforces OnTrack invariants: events always dated, no minute/hour alerts without dueTime, invalid IDs/RRULEs dropped', () => {
    const draft = sanitizeQuickCaptureDraft(
      {
        kind: 'event',
        title: 'Examen de Cálculo',
        due_date: null,
        due_time: null,
        type_id: 'type-archived',
        rrule: 'NOT_A_VALID_RRULE',
        alerts: [
          { unit: 'hours', value: 1, at_time: null },
          { unit: 'minutes', value: 15, at_time: null },
          { unit: 'days', value: 1, at_time: '14:30' },
        ],
        notes: '   ',
      },
      { activeTypes, todayIso: '2026-12-23' },
    );

    expect(draft).toEqual({
      kind: 'event',
      title: 'Examen de Cálculo',
      dueDate: '2026-12-23',
      dueTime: null,
      typeId: null,
      rrule: null,
      alertsConfig: [{ unit: 'days', value: 1, at_time: '14:30' }],
      notes: null,
      transcript: null,
    });
  });

  it('inherits active type default_alerts when model omits alerts on a dated item', () => {
    const draft = sanitizeQuickCaptureDraft(
      {
        kind: 'task',
        title: 'Pagar recibo de electricidad',
        due_date: '2026-12-28',
        due_time: null,
        type_id: 'type-pagos',
        rrule: null,
        alerts: [],
      },
      { activeTypes, todayIso: '2026-12-23' },
    );

    expect(draft?.typeId).toBe('type-pagos');
    expect(draft?.alertsConfig).toEqual([
      { unit: 'days', value: 3, at_time: null },
      { unit: 'days', value: 0, at_time: null },
    ]);
  });

  it('returns null when title is empty or missing', () => {
    expect(
      sanitizeQuickCaptureDraft(
        { kind: 'task', title: '   ' },
        { activeTypes, todayIso: '2026-12-23' },
      ),
    ).toBeNull();
    expect(sanitizeQuickCaptureDraft(null, { activeTypes, todayIso: '2026-12-23' })).toBeNull();
  });
});

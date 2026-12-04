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
} from '@/modules/ontrack/utils/calendarUtils';
import {
  buildOnTrackDailyDigest,
  renderOnTrackDailyEmail,
} from '@/modules/ontrack/utils/dailyEmailUtils';
import { formatTime12hEs, getTodayIsoInTimezone } from '@/modules/ontrack/utils/dateUtils';
import { groupItemsForListView } from '@/modules/ontrack/utils/listUtils';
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

function makeItem(overrides: Partial<OnTrackItem>): OnTrackItem {
  return {
    id: 'item-1',
    user_id: 'user-1',
    series_id: null,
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

    // Dec 8 has routine tasks (excluded) + 1 weekly routine event (no preview dot, no overdue)
    expect(dec08?.dotColors).toEqual([]);
    expect(dec08?.overflowCount).toBe(0);
    expect(dec08?.hasOverdue).toBe(false);
    expect(dec08?.itemCount).toBe(1);

    // Day detail / Week view for Dec 8 shows only the weekly routine event (never routine tasks)
    const dec08Detail = getItemsForCalendarDate(items, '2026-12-08', '2026-12-10');
    expect(dec08Detail.map((i) => i.id)).toEqual(['weekly-event']);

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

  it('includes overdue tasks, excludes past events, sorts today timed then punctual then routine, and renders branded HTML', () => {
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
    expect(digest.today.map((i) => i.id)).toEqual([
      'today-event-timed',
      'today-punctual',
      'today-routine',
    ]);

    const rendered = renderOnTrackDailyEmail({ digest, defaultAlertTime: '07:00' });
    expect(rendered.subject).toContain('4 pendientes para hoy');
    expect(rendered.htmlContent).toContain('#1F4A35');
    expect(rendered.htmlContent).toContain('#2F6DB5'); // azul strong
    expect(rendered.htmlContent).toContain('#D1B9DE'); // violeta muted for routine
    expect(rendered.htmlContent).toContain('Pagar internet');
    expect(rendered.htmlContent).toContain('Cita médica');
    expect(rendered.htmlContent).not.toContain('Evento pasado que no debe salir');
    expect(rendered.textContent).toContain('ATRASADAS (1)');
    expect(rendered.textContent).toContain('PARA HOY (3)');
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

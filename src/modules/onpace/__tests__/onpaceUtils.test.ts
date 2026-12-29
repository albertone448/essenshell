import {
  type OnPaceHabit,
  type OnPaceHabitLog,
  type OnPaceHabitPeriod,
} from '@/modules/onpace/types';
import { computeGoalProgress, isGoalItemCompleted } from '@/modules/onpace/utils/goalUtils';
import {
  buildMonthDays,
  buildRecentMonthDaysStrip,
  canNavigateNextMonth,
  computeInitialMatrixScrollX,
  countHabitActiveDaysInMonth,
  filterHabitsForDate,
  filterHabitsForMonth,
  formatMonthTitleEs,
  getDaysInMonth,
  getDayState,
  groupPeriodsByHabit,
  isHabitActiveOnDate,
  shiftMonthStart,
} from '@/modules/onpace/utils/monthUtils';
import { buildMonthlyPulseSeries } from '@/modules/onpace/utils/pulseUtils';
import {
  formatMonthlySummaryText,
  formatOnPaceHomeSummary,
} from '@/modules/onpace/utils/summaryUtils';

function makeHabit(overrides: Partial<OnPaceHabit>): OnPaceHabit {
  return {
    id: 'h-1',
    user_id: 'u-1',
    name: 'Lectura',
    position: 0,
    started_on: '2026-11-01',
    archived_at: null,
    created_at: '2026-11-01T12:00:00Z',
    updated_at: '2026-11-01T12:00:00Z',
    ...overrides,
  };
}

describe('onpace monthUtils', () => {
  it('computes month lengths including leap years and caps next-month navigation at today', () => {
    expect(getDaysInMonth('2024-02-01')).toBe(29);
    expect(getDaysInMonth('2026-02-01')).toBe(28);
    expect(buildMonthDays('2026-11-01')).toHaveLength(30);
    expect(shiftMonthStart('2026-12-01', -1)).toBe('2026-11-01');
    expect(shiftMonthStart('2026-12-01', 1)).toBe('2027-01-01');
    expect(formatMonthTitleEs('2026-12-01')).toBe('Diciembre 2026');

    expect(canNavigateNextMonth('2026-11-01', '2026-12-10')).toBe(true);
    expect(canNavigateNextMonth('2026-12-01', '2026-12-10')).toBe(false);
  });

  it('classifies day states into readonly (past month), editable (<= today), and future (> today)', () => {
    const today = '2026-12-10';
    expect(getDayState('2026-11-30', today)).toBe('readonly');
    expect(getDayState('2026-12-01', today)).toBe('editable');
    expect(getDayState('2026-12-10', today)).toBe('editable');
    expect(getDayState('2026-12-11', today)).toBe('future');
  });

  it('builds a recent 7-day strip clamped to the start of the current month', () => {
    expect(buildRecentMonthDaysStrip('2026-12-03')).toEqual([
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
    ]);
    expect(buildRecentMonthDaysStrip('2026-12-10')).toHaveLength(7);
  });

  it('supports multiple archive/restore periods with same-day effect and omits inactive-all-month habits', () => {
    const habits: OnPaceHabit[] = [
      makeHabit({
        id: 'active',
        name: 'Ejercicio',
        position: 0,
        started_on: '2026-11-01',
        archived_at: null,
      }),
      makeHabit({
        id: 'archived-nov',
        name: 'Diario',
        position: 1,
        started_on: '2026-11-01',
        archived_at: '2026-11-20T12:00:00Z',
      }),
      makeHabit({
        id: 'fluctuating',
        name: 'Guitarra',
        position: 2,
        started_on: '2026-12-01',
        archived_at: null,
      }),
    ];

    // Fluctuating habit: active Dec 1..9 (archived Dec 10), restored Dec 15 (archived Dec 16), restored Dec 20..end
    const periods: OnPaceHabitPeriod[] = [
      {
        id: 'p-1',
        user_id: 'u-1',
        habit_id: 'active',
        started_on: '2026-11-01',
        ended_on: null,
        created_at: '',
      },
      {
        id: 'p-2',
        user_id: 'u-1',
        habit_id: 'archived-nov',
        started_on: '2026-11-01',
        ended_on: '2026-11-20',
        created_at: '',
      },
      {
        id: 'p-3',
        user_id: 'u-1',
        habit_id: 'fluctuating',
        started_on: '2026-12-01',
        ended_on: '2026-12-10',
        created_at: '',
      },
      {
        id: 'p-4',
        user_id: 'u-1',
        habit_id: 'fluctuating',
        started_on: '2026-12-15',
        ended_on: '2026-12-16',
        created_at: '',
      },
      {
        id: 'p-5',
        user_id: 'u-1',
        habit_id: 'fluctuating',
        started_on: '2026-12-20',
        ended_on: null,
        created_at: '',
      },
    ];

    const byHabit = groupPeriodsByHabit(periods);

    // Day-by-day exactness on the fluctuating habit (same-day effect on archive & restore)
    const flucPeriods = byHabit.get('fluctuating');
    expect(isHabitActiveOnDate(flucPeriods, '2026-12-09')).toBe(true);
    expect(isHabitActiveOnDate(flucPeriods, '2026-12-10')).toBe(false); // archived on day 10
    expect(isHabitActiveOnDate(flucPeriods, '2026-12-14')).toBe(false);
    expect(isHabitActiveOnDate(flucPeriods, '2026-12-15')).toBe(true); // restored on day 15
    expect(isHabitActiveOnDate(flucPeriods, '2026-12-16')).toBe(false); // archived on day 16
    expect(isHabitActiveOnDate(flucPeriods, '2026-12-19')).toBe(false);
    expect(isHabitActiveOnDate(flucPeriods, '2026-12-20')).toBe(true); // restored on day 20
    expect(isHabitActiveOnDate(flucPeriods, '2026-12-31')).toBe(true);

    // Exact active day count in December: 9 (1..9) + 1 (15) + 12 (20..31) = 22 days
    expect(countHabitActiveDaysInMonth(flucPeriods, '2026-12-01')).toBe(22);

    // December omits 'archived-nov' completely (inactive all month, no logs)
    expect(filterHabitsForMonth(habits, byHabit, [], '2026-12-01').map((h) => h.id)).toEqual([
      'active',
      'fluctuating',
    ]);

    // November includes 'active' and 'archived-nov', omits 'fluctuating' (started in December)
    expect(filterHabitsForMonth(habits, byHabit, [], '2026-11-01').map((h) => h.id)).toEqual([
      'active',
      'archived-nov',
    ]);

    // TodayMobileView per-day filtering hides fluctuating on archived day 10, shows on restored day 15
    expect(filterHabitsForDate(habits, byHabit, '2026-12-10').map((h) => h.id)).toEqual(['active']);
    expect(filterHabitsForDate(habits, byHabit, '2026-12-15').map((h) => h.id)).toEqual([
      'active',
      'fluctuating',
    ]);
  });
});

describe('onpace pulseUtils', () => {
  it('computes absolute daily counts including mid-month archived habits and stops at today', () => {
    const logs: OnPaceHabitLog[] = [
      { user_id: 'u-1', habit_id: 'h-1', log_date: '2026-12-01', created_at: '' },
      { user_id: 'u-1', habit_id: 'h-archived', log_date: '2026-12-01', created_at: '' },
      { user_id: 'u-1', habit_id: 'h-1', log_date: '2026-12-02', created_at: '' },
    ];

    const series = buildMonthlyPulseSeries({
      monthStartIso: '2026-12-01',
      todayIso: '2026-12-03',
      logs,
      visibleHabitsCount: 3,
    });

    expect(series.maxCount).toBe(3);
    expect(series.points[0]).toMatchObject({ dayNumber: 1, count: 2, isFuture: false });
    expect(series.points[1]).toMatchObject({ dayNumber: 2, count: 1, isFuture: false });
    expect(series.points[2]).toMatchObject({ dayNumber: 3, count: 0, isFuture: false });
    expect(series.points[3]).toMatchObject({ dayNumber: 4, count: 0, isFuture: true });
  });
});

describe('onpace goalUtils & summaryUtils', () => {
  it('derives completion strictly from non-empty trimmed text and formats numeric/open progress', () => {
    expect(isGoalItemCompleted('')).toBe(false);
    expect(isGoalItemCompleted('   ')).toBe(false);
    expect(isGoalItemCompleted('Random Access Memories')).toBe(true);

    expect(
      computeGoalProgress({ target_count: 3 }, [
        { content: 'Álbum 1' },
        { content: 'Álbum 2' },
        { content: '   ' },
      ]),
    ).toEqual({
      completedCount: 2,
      targetCount: 3,
      extraCount: 0,
      badgeLabel: '2/3',
    });

    expect(
      computeGoalProgress({ target_count: 2 }, [
        { content: 'A' },
        { content: 'B' },
        { content: 'C' },
      ]).badgeLabel,
    ).toBe('3/2 (+1)');

    expect(computeGoalProgress({ target_count: null }, [{ content: 'Libro 1' }]).badgeLabel).toBe(
      '1 entrada',
    );
  });

  it('formats Home summary in neutral tone and day-1 monthly summary text', () => {
    expect(formatOnPaceHomeSummary({ completed_today: 0, active_habits_count: 0 })).toEqual({
      text: 'Sin hábitos activos',
      tone: 'muted',
    });
    expect(formatOnPaceHomeSummary({ completed_today: 4, active_habits_count: 6 })).toEqual({
      text: 'Hoy: 4/6 hábitos',
      tone: 'default',
    });

    const monthlyText = formatMonthlySummaryText({
      monthTitle: 'Noviembre 2026',
      habits: [{ name: 'Ejercicio', loggedDays: 18, eligibleDays: 30 }],
      goals: [
        { title: 'Álbumes', completedCount: 4, targetCount: 3 },
        { title: 'Lecturas', completedCount: 2, targetCount: null },
      ],
    });
    expect(monthlyText).toContain('Resumen de Noviembre 2026');
    expect(monthlyText).toContain('• Ejercicio: 18/30 días');
    expect(monthlyText).toContain('• Álbumes: 4/3 (+1)');
    expect(monthlyText).toContain('• Lecturas: 2 entradas');
  });

  it('tracks daily active-habit ceiling and flags variable ceilings across a month', () => {
    const stablePeriods = new Map([
      ['h1', [{ started_on: '2026-11-01', ended_on: null }]],
      ['h2', [{ started_on: '2026-11-01', ended_on: null }]],
    ]);
    const stableSeries = buildMonthlyPulseSeries({
      monthStartIso: '2026-12-01',
      todayIso: '2026-12-10',
      logs: [],
      visibleHabitsCount: 2,
      periodsByHabit: stablePeriods,
    });
    expect(stableSeries.hasVariableCeiling).toBe(false);
    expect(stableSeries.points[0].activeHabitsCount).toBe(2);
    expect(stableSeries.points[15].activeHabitsCount).toBe(2);

    const variablePeriods = new Map([
      ['h1', [{ started_on: '2026-11-01', ended_on: null }]],
      ['h2', [{ started_on: '2026-11-01', ended_on: '2026-12-06' }]],
    ]);
    const variableSeries = buildMonthlyPulseSeries({
      monthStartIso: '2026-12-01',
      todayIso: '2026-12-10',
      logs: [],
      visibleHabitsCount: 2,
      periodsByHabit: variablePeriods,
    });
    expect(variableSeries.hasVariableCeiling).toBe(true);
    expect(variableSeries.maxCount).toBe(2);
    // Dec 5 (index 4): both active -> ceiling 2
    expect(variableSeries.points[4].activeHabitsCount).toBe(2);
    // Dec 6 (index 5): h2 archived -> ceiling drops to 1
    expect(variableSeries.points[5].activeHabitsCount).toBe(1);
  });

  it('computes initial horizontal scroll offset to keep today visible in overflowing monthly grids', () => {
    // 31 days * 32px = 992px content, 320px viewport (10 columns visible)
    expect(
      computeInitialMatrixScrollX({
        monthStartIso: '2026-12-01',
        todayIso: '2026-12-05',
        daysInMonth: 31,
        contentWidth: 992,
        viewportWidth: 320,
      }),
    ).toBe(0);

    // Day 28 -> targetRightEdge = 29 * 32 = 928 -> 928 - 320 = 608
    expect(
      computeInitialMatrixScrollX({
        monthStartIso: '2026-12-01',
        todayIso: '2026-12-28',
        daysInMonth: 31,
        contentWidth: 992,
        viewportWidth: 320,
      }),
    ).toBe(608);

    // Day 31 -> clamped to maxScrollX = 992 - 320 = 672
    expect(
      computeInitialMatrixScrollX({
        monthStartIso: '2026-12-01',
        todayIso: '2026-12-31',
        daysInMonth: 31,
        contentWidth: 992,
        viewportWidth: 320,
      }),
    ).toBe(672);

    // Past month always starts at day 1 (scrollX = 0)
    expect(
      computeInitialMatrixScrollX({
        monthStartIso: '2026-11-01',
        todayIso: '2026-12-29',
        daysInMonth: 30,
        contentWidth: 960,
        viewportWidth: 320,
      }),
    ).toBe(0);

    // Fits without scrolling -> 0
    expect(
      computeInitialMatrixScrollX({
        monthStartIso: '2026-12-01',
        todayIso: '2026-12-29',
        daysInMonth: 31,
        contentWidth: 682,
        viewportWidth: 800,
      }),
    ).toBe(0);
  });
});

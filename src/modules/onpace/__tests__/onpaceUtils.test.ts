import { type OnPaceHabit, type OnPaceHabitLog } from '@/modules/onpace/types';
import { computeGoalProgress, isGoalItemCompleted } from '@/modules/onpace/utils/goalUtils';
import {
  buildMonthDays,
  buildRecentMonthDaysStrip,
  canNavigateNextMonth,
  filterHabitsForMonth,
  formatMonthTitleEs,
  getDaysInMonth,
  getDayState,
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

  it('filters habits differently for current month (active only) vs closed month (historically active)', () => {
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
        id: 'started-dec',
        name: 'Guitarra',
        position: 2,
        started_on: '2026-12-02',
        archived_at: null,
      }),
    ];

    expect(filterHabitsForMonth(habits, '2026-12-01', '2026-12-10').map((h) => h.id)).toEqual([
      'active',
      'started-dec',
    ]);
    expect(filterHabitsForMonth(habits, '2026-11-01', '2026-12-10').map((h) => h.id)).toEqual([
      'active',
      'archived-nov',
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
});

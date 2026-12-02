import { type OnPaceHomeSummaryCounts } from '@/modules/onpace/types';
import { type ModuleHomeSummary } from '@/modules/types';

/**
 * Formats the 1-line Home card summary for OnPace:
 * - No active habits -> "Sin hábitos activos" (muted)
 * - Active habits -> "Hoy: X/Y hábitos" (neutral default tone, never error/guilt)
 */
export function formatOnPaceHomeSummary(counts: OnPaceHomeSummaryCounts): ModuleHomeSummary {
  const active = Math.max(0, counts.active_habits_count);
  const completed = Math.max(0, counts.completed_today);

  if (active === 0) {
    return {
      text: 'Sin hábitos activos',
      tone: 'muted',
    };
  }

  return {
    text: `Hoy: ${completed}/${active} hábitos`,
    tone: 'default',
  };
}

export interface MonthlySummaryHabitStat {
  name: string;
  loggedDays: number;
  eligibleDays: number;
}

export interface MonthlySummaryGoalStat {
  title: string;
  completedCount: number;
  targetCount: number | null;
}

/** Formats the day-1 monthly reflection/habit summary for Telegram. */
export function formatMonthlySummaryText(params: {
  monthTitle: string;
  habits: readonly MonthlySummaryHabitStat[];
  goals: readonly MonthlySummaryGoalStat[];
}): string {
  const lines: string[] = [`Resumen de ${params.monthTitle}`];

  if (params.habits.length > 0) {
    lines.push('');
    lines.push('Hábitos:');
    for (const habit of params.habits) {
      lines.push(`• ${habit.name}: ${habit.loggedDays}/${habit.eligibleDays} días`);
    }
  }

  if (params.goals.length > 0) {
    lines.push('');
    lines.push('Metas:');
    for (const goal of params.goals) {
      if (goal.targetCount !== null) {
        const extra = Math.max(0, goal.completedCount - goal.targetCount);
        const suffix = extra > 0 ? ` (+${extra})` : '';
        lines.push(`• ${goal.title}: ${goal.completedCount}/${goal.targetCount}${suffix}`);
      } else {
        const label = goal.completedCount === 1 ? '1 entrada' : `${goal.completedCount} entradas`;
        lines.push(`• ${goal.title}: ${label}`);
      }
    }
  }

  return lines.join('\n');
}

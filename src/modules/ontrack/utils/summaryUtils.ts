import { type OnTrackHomeSummaryCounts } from '@/modules/ontrack/types';

export interface HomeSummaryDisplay {
  text: string;
  tone: 'default' | 'error' | 'muted';
}

/**
 * Formats the 1-line priority summary exposed to the Home module card:
 * 1. Overdue tasks take priority in semantic error tone (e.g. "2 atrasadas · 3 para hoy").
 * 2. Otherwise breaks down today's tasks and events omitting zeros (e.g. "3 tareas hoy · 1 evento").
 * 3. When today is clear, returns "Al día" in muted tone.
 */
export function formatHomeSummary(counts: OnTrackHomeSummaryCounts): HomeSummaryDisplay {
  const overdue = Math.max(0, counts.overdue_count);
  const todayTasks = Math.max(0, counts.today_tasks_count);
  const todayEvents = Math.max(0, counts.today_events_count);
  const todayTotal = todayTasks + todayEvents;

  if (overdue > 0) {
    const overdueLabel = overdue === 1 ? '1 atrasada' : `${overdue} atrasadas`;
    if (todayTotal > 0) {
      return {
        text: `${overdueLabel} · ${todayTotal} para hoy`,
        tone: 'error',
      };
    }
    return {
      text: overdueLabel,
      tone: 'error',
    };
  }

  if (todayTasks > 0 && todayEvents > 0) {
    const taskLabel = todayTasks === 1 ? '1 tarea hoy' : `${todayTasks} tareas hoy`;
    const eventLabel = todayEvents === 1 ? '1 evento' : `${todayEvents} eventos`;
    return {
      text: `${taskLabel} · ${eventLabel}`,
      tone: 'default',
    };
  }

  if (todayTasks > 0) {
    return {
      text: todayTasks === 1 ? '1 tarea hoy' : `${todayTasks} tareas hoy`,
      tone: 'default',
    };
  }

  if (todayEvents > 0) {
    return {
      text: todayEvents === 1 ? '1 evento hoy' : `${todayEvents} eventos hoy`,
      tone: 'default',
    };
  }

  return {
    text: 'Al día',
    tone: 'muted',
  };
}

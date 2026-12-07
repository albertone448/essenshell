import { type OnCubeHomeSummaryRow } from '@/modules/oncube/types';
import { formatDurationMs, formatRelativeTimeEs } from '@/modules/oncube/utils/timeFormatUtils';
import { type ModuleHomeSummary } from '@/modules/types';

/** Formats the Home card summary for OnCube from the latest active-puzzle solve. */
export function formatOnCubeHomeSummary(
  row: OnCubeHomeSummaryRow | null,
  nowMs: number = Date.now(),
): ModuleHomeSummary {
  if (!row) {
    return { text: 'Sin tiempos aún', tone: 'muted' };
  }

  const timeLabel = formatDurationMs(row.duration_ms, { unit: true });
  const relativeLabel = formatRelativeTimeEs(row.created_at, nowMs);

  return {
    text: `${row.puzzle_name} · ${timeLabel} · ${relativeLabel}`,
    tone: 'default',
  };
}

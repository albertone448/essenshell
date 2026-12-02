import { isSupabaseConfigured, supabase } from '@/core/supabase';
import { type OnTrackHomeSummaryCounts } from '@/modules/ontrack/types';
import { formatHomeSummary } from '@/modules/ontrack/utils/summaryUtils';
import { type ModuleHomeSummary } from '@/modules/types';

/**
 * Public Home summary provider for OnTrack.
 * Consumes the read-only `ontrack_get_home_summary` RPC so the shell stays decoupled from OnTrack tables.
 */
export async function getOnTrackHomeSummary(): Promise<ModuleHomeSummary> {
  if (!isSupabaseConfigured) {
    return { text: 'Al día', tone: 'muted' };
  }

  const { data, error } = await supabase.rpc('ontrack_get_home_summary');
  if (error || !data) {
    return { text: 'Al día', tone: 'muted' };
  }

  const row = (Array.isArray(data) ? data[0] : data) as OnTrackHomeSummaryCounts | undefined;
  if (!row) {
    return { text: 'Al día', tone: 'muted' };
  }

  return formatHomeSummary({
    overdue_count: Number(row.overdue_count ?? 0),
    today_tasks_count: Number(row.today_tasks_count ?? 0),
    today_events_count: Number(row.today_events_count ?? 0),
  });
}

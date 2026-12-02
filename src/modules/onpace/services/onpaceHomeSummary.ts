import { isSupabaseConfigured, supabase } from '@/core/supabase';
import { type OnPaceHomeSummaryCounts } from '@/modules/onpace/types';
import { formatOnPaceHomeSummary } from '@/modules/onpace/utils/summaryUtils';
import { type ModuleHomeSummary } from '@/modules/types';

/**
 * Public Home summary provider for OnPace.
 * Consumes the read-only `onpace_get_home_summary` RPC without exposing internal tables to core/.
 */
export async function getOnPaceHomeSummary(): Promise<ModuleHomeSummary> {
  if (!isSupabaseConfigured) {
    return { text: 'Sin hábitos activos', tone: 'muted' };
  }

  const { data, error } = await supabase.rpc('onpace_get_home_summary');
  if (error || !data) {
    return { text: 'Sin hábitos activos', tone: 'muted' };
  }

  const row = (Array.isArray(data) ? data[0] : data) as OnPaceHomeSummaryCounts | undefined;
  if (!row) {
    return { text: 'Sin hábitos activos', tone: 'muted' };
  }

  return formatOnPaceHomeSummary({
    completed_today: Number(row.completed_today ?? 0),
    active_habits_count: Number(row.active_habits_count ?? 0),
  });
}

import { isSupabaseConfigured, supabase } from '@/core/supabase';
import { type OnCubeHomeSummaryRow } from '@/modules/oncube/types';
import { formatOnCubeHomeSummary } from '@/modules/oncube/utils/summaryUtils';
import { type ModuleHomeSummary } from '@/modules/types';

/**
 * Public Home summary provider for OnCube.
 * Consumes the read-only `oncube_get_home_summary` RPC without exposing internal tables to core/.
 */
export async function getOnCubeHomeSummary(): Promise<ModuleHomeSummary> {
  if (!isSupabaseConfigured) {
    return { text: 'Sin tiempos aún', tone: 'muted' };
  }

  const { data, error } = await supabase.rpc('oncube_get_home_summary');
  if (error || !data) {
    return { text: 'Sin tiempos aún', tone: 'muted' };
  }

  const row = (Array.isArray(data) ? data[0] : data) as OnCubeHomeSummaryRow | undefined;
  if (!row || !row.puzzle_name) {
    return { text: 'Sin tiempos aún', tone: 'muted' };
  }

  return formatOnCubeHomeSummary({
    puzzle_id: row.puzzle_id,
    puzzle_name: row.puzzle_name,
    duration_ms: Number(row.duration_ms),
    created_at: row.created_at,
  });
}

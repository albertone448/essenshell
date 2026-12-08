import { isSupabaseConfigured, supabase } from '@/core/supabase';
import {
  type OnCubeManageablePuzzle,
  type OnCubePuzzle,
  type OnCubePuzzleOverview,
  type OnCubePuzzleStats,
  type OnCubeSolve,
  type OnCubeUserPuzzle,
} from '@/modules/oncube/types';

export async function ensureSeededOnCubeDefaults(): Promise<void> {
  if (!isSupabaseConfigured) {
    return;
  }
  const { error } = await supabase.rpc('oncube_seed_defaults');
  if (error) {
    throw new Error(error.message);
  }
}

export async function fetchOnCubePuzzleOverview(): Promise<OnCubePuzzleOverview[]> {
  if (!isSupabaseConfigured) {
    return [];
  }

  await ensureSeededOnCubeDefaults();

  const { data, error } = await supabase.rpc('oncube_get_puzzle_overview');
  if (error) {
    throw new Error(error.message);
  }

  const rows = (Array.isArray(data) ? data : []) as OnCubePuzzleOverview[];
  return rows.map((row) => ({
    puzzle_id: row.puzzle_id,
    puzzle_name: row.puzzle_name,
    position: Number(row.position ?? 0),
    solve_count: Number(row.solve_count ?? 0),
    pb_ms: row.pb_ms === null || row.pb_ms === undefined ? null : Number(row.pb_ms),
    ao5_ms: row.ao5_ms === null || row.ao5_ms === undefined ? null : Number(row.ao5_ms),
    last_duration_ms:
      row.last_duration_ms === null || row.last_duration_ms === undefined
        ? null
        : Number(row.last_duration_ms),
    last_created_at: row.last_created_at ?? null,
  }));
}

export async function fetchManageablePuzzles(userId: string): Promise<OnCubeManageablePuzzle[]> {
  if (!isSupabaseConfigured) {
    return [];
  }

  await ensureSeededOnCubeDefaults();

  const [catalogRes, userRes] = await Promise.all([
    supabase
      .from('oncube_puzzles')
      .select('id, name, position')
      .order('position', { ascending: true }),
    supabase
      .from('oncube_user_puzzles')
      .select('user_id, puzzle_id, enabled, position, updated_at')
      .eq('user_id', userId),
  ]);

  if (catalogRes.error) {
    throw new Error(catalogRes.error.message);
  }
  if (userRes.error) {
    throw new Error(userRes.error.message);
  }

  const catalog = (catalogRes.data ?? []) as OnCubePuzzle[];
  const userRows = (userRes.data ?? []) as OnCubeUserPuzzle[];
  const userByPuzzle = new Map(userRows.map((row) => [row.puzzle_id, row]));

  return catalog
    .map((puzzle) => {
      const pref = userByPuzzle.get(puzzle.id);
      return {
        id: puzzle.id,
        name: puzzle.name,
        enabled: pref ? pref.enabled : false,
        position: pref ? pref.position : puzzle.position,
      };
    })
    .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name));
}

export async function setUserPuzzleEnabled(params: {
  userId: string;
  puzzleId: string;
  enabled: boolean;
  position: number;
}): Promise<void> {
  if (!isSupabaseConfigured) {
    return;
  }

  const { error } = await supabase.from('oncube_user_puzzles').upsert(
    {
      user_id: params.userId,
      puzzle_id: params.puzzleId,
      enabled: params.enabled,
      position: params.position,
    },
    { onConflict: 'user_id,puzzle_id' },
  );

  if (error) {
    throw new Error(error.message);
  }
}

export async function fetchPuzzleStats(puzzleId: string): Promise<OnCubePuzzleStats> {
  if (!isSupabaseConfigured) {
    return { solve_count: 0, pb_ms: null };
  }

  const { data, error } = await supabase.rpc('oncube_get_puzzle_stats', {
    p_puzzle_id: puzzleId,
  });
  if (error) {
    throw new Error(error.message);
  }

  const row = (Array.isArray(data) ? data[0] : data) as OnCubePuzzleStats | undefined;
  return {
    solve_count: Number(row?.solve_count ?? 0),
    pb_ms: row?.pb_ms === null || row?.pb_ms === undefined ? null : Number(row.pb_ms),
  };
}

export async function fetchPuzzleSolves(params: {
  userId: string;
  puzzleId: string;
  limit: number;
  offset?: number;
}): Promise<OnCubeSolve[]> {
  if (!isSupabaseConfigured) {
    return [];
  }

  const offset = params.offset ?? 0;
  const { data, error } = await supabase
    .from('oncube_solves')
    .select('id, user_id, puzzle_id, duration_ms, scramble, created_at')
    .eq('user_id', params.userId)
    .eq('puzzle_id', params.puzzleId)
    .order('created_at', { ascending: false })
    .range(offset, offset + params.limit - 1);

  if (error) {
    throw new Error(error.message);
  }

  return ((data ?? []) as OnCubeSolve[]).map((row) => ({
    ...row,
    duration_ms: Number(row.duration_ms),
  }));
}

export async function createSolve(params: {
  userId: string;
  puzzleId: string;
  durationMs: number;
  scramble: string;
}): Promise<OnCubeSolve> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase no está configurado.');
  }

  const { data, error } = await supabase
    .from('oncube_solves')
    .insert({
      user_id: params.userId,
      puzzle_id: params.puzzleId,
      duration_ms: Math.max(1, Math.round(params.durationMs)),
      scramble: params.scramble.trim(),
    })
    .select('id, user_id, puzzle_id, duration_ms, scramble, created_at')
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'No pudimos guardar el tiempo.');
  }

  const row = data as OnCubeSolve;
  return {
    ...row,
    duration_ms: Number(row.duration_ms),
  };
}

export async function deleteSolve(params: { userId: string; solveId: string }): Promise<void> {
  if (!isSupabaseConfigured) {
    return;
  }

  const { error } = await supabase
    .from('oncube_solves')
    .delete()
    .eq('id', params.solveId)
    .eq('user_id', params.userId);

  if (error) {
    throw new Error(error.message);
  }
}

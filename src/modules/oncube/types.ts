export type KnownOnCubePuzzleId = '3x3' | '2x2' | '4x4' | '5x5' | 'pyraminx';

export interface OnCubePuzzle {
  id: string;
  name: string;
  position: number;
}

export interface OnCubeUserPuzzle {
  user_id: string;
  puzzle_id: string;
  enabled: boolean;
  position: number;
  updated_at: string;
}

export interface OnCubeManageablePuzzle {
  id: string;
  name: string;
  enabled: boolean;
  position: number;
}

export interface OnCubePuzzleOverview {
  puzzle_id: string;
  puzzle_name: string;
  position: number;
  solve_count: number;
  pb_ms: number | null;
  ao5_ms: number | null;
  last_duration_ms: number | null;
  last_created_at: string | null;
}

export interface OnCubePuzzleStats {
  solve_count: number;
  pb_ms: number | null;
}

export interface OnCubeSolve {
  id: string;
  user_id: string;
  puzzle_id: string;
  duration_ms: number;
  scramble: string;
  created_at: string;
}

export interface OnCubeHomeSummaryRow {
  puzzle_id: string;
  puzzle_name: string;
  duration_ms: number;
  created_at: string;
}

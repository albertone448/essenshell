import { type KnownOnCubePuzzleId } from '@/modules/oncube/types';

type CubeAxis = 'UD' | 'LR' | 'FB';

interface AxisMoveSpec {
  symbol: string;
  axis: CubeAxis;
}

interface AxisCubeScrambleSpec {
  kind: 'axis-cube';
  length: number;
  moves: readonly AxisMoveSpec[];
  modifiers: readonly string[];
}

interface PyraminxScrambleSpec {
  kind: 'pyraminx';
  layerLength: number;
  layers: readonly string[];
  tips: readonly string[];
  modifiers: readonly string[];
}

type PuzzleScrambleSpec = AxisCubeScrambleSpec | PyraminxScrambleSpec;

const CUBE_MODIFIERS = ['', "'", '2'] as const;
const PYRAMINX_MODIFIERS = ['', "'"] as const;

const TWO_BY_TWO_MOVES: readonly AxisMoveSpec[] = [
  { symbol: 'U', axis: 'UD' },
  { symbol: 'R', axis: 'LR' },
  { symbol: 'F', axis: 'FB' },
];

const STANDARD_CUBE_FACES: readonly AxisMoveSpec[] = [
  { symbol: 'U', axis: 'UD' },
  { symbol: 'D', axis: 'UD' },
  { symbol: 'L', axis: 'LR' },
  { symbol: 'R', axis: 'LR' },
  { symbol: 'F', axis: 'FB' },
  { symbol: 'B', axis: 'FB' },
];

const WIDE_CUBE_MOVES: readonly AxisMoveSpec[] = [
  { symbol: 'Uw', axis: 'UD' },
  { symbol: 'Dw', axis: 'UD' },
  { symbol: 'Lw', axis: 'LR' },
  { symbol: 'Rw', axis: 'LR' },
  { symbol: 'Fw', axis: 'FB' },
  { symbol: 'Bw', axis: 'FB' },
];

const BIG_CUBE_MOVES: readonly AxisMoveSpec[] = [...STANDARD_CUBE_FACES, ...WIDE_CUBE_MOVES];

const PYRAMINX_LAYERS = ['U', 'R', 'L', 'B'] as const;
const PYRAMINX_TIPS = ['u', 'r', 'l', 'b'] as const;

const PUZZLE_SCRAMBLE_SPECS: Record<KnownOnCubePuzzleId, PuzzleScrambleSpec> = {
  '2x2': {
    kind: 'axis-cube',
    length: 10,
    moves: TWO_BY_TWO_MOVES,
    modifiers: CUBE_MODIFIERS,
  },
  '3x3': {
    kind: 'axis-cube',
    length: 20,
    moves: STANDARD_CUBE_FACES,
    modifiers: CUBE_MODIFIERS,
  },
  '4x4': {
    kind: 'axis-cube',
    length: 40,
    moves: BIG_CUBE_MOVES,
    modifiers: CUBE_MODIFIERS,
  },
  '5x5': {
    kind: 'axis-cube',
    length: 60,
    moves: BIG_CUBE_MOVES,
    modifiers: CUBE_MODIFIERS,
  },
  pyraminx: {
    kind: 'pyraminx',
    layerLength: 10,
    layers: PYRAMINX_LAYERS,
    tips: PYRAMINX_TIPS,
    modifiers: PYRAMINX_MODIFIERS,
  },
};

function pickIndex(length: number, rng: () => number): number {
  const raw = rng();
  const clamped = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 0.999999999) : 0;
  return Math.floor(clamped * length);
}

function getScrambleSpec(puzzleId: string): PuzzleScrambleSpec {
  if (Object.prototype.hasOwnProperty.call(PUZZLE_SCRAMBLE_SPECS, puzzleId)) {
    return PUZZLE_SCRAMBLE_SPECS[puzzleId as KnownOnCubePuzzleId];
  }
  return PUZZLE_SCRAMBLE_SPECS['3x3'];
}

function parseToken(token: string): { symbol: string; modifier: string } | null {
  const match = /^([A-Za-z]+)(['2]?)$/.exec(token);
  if (!match) {
    return null;
  }
  return {
    symbol: match[1],
    modifier: match[2],
  };
}

function generateAxisCubeScramble(spec: AxisCubeScrambleSpec, rng: () => number): string {
  const result: string[] = [];
  let currentAxis: CubeAxis | null = null;
  const usedOnAxis = new Set<string>();

  for (let i = 0; i < spec.length; i += 1) {
    const candidates = spec.moves.filter(
      (move) => move.axis !== currentAxis || !usedOnAxis.has(move.symbol),
    );

    const chosen = candidates[pickIndex(candidates.length, rng)];
    const modifier = spec.modifiers[pickIndex(spec.modifiers.length, rng)];

    result.push(`${chosen.symbol}${modifier}`);

    if (chosen.axis !== currentAxis) {
      currentAxis = chosen.axis;
      usedOnAxis.clear();
    }
    usedOnAxis.add(chosen.symbol);
  }

  return result.join(' ');
}

function isValidAxisCubeScramble(spec: AxisCubeScrambleSpec, tokens: readonly string[]): boolean {
  if (tokens.length !== spec.length) {
    return false;
  }

  const moveBySymbol = new Map<string, AxisMoveSpec>(spec.moves.map((m) => [m.symbol, m]));
  const allowedModifiers = new Set<string>(spec.modifiers);

  let currentAxis: CubeAxis | null = null;
  const usedOnAxis = new Set<string>();

  for (const token of tokens) {
    const parsed = parseToken(token);
    if (!parsed || !allowedModifiers.has(parsed.modifier)) {
      return false;
    }

    const move = moveBySymbol.get(parsed.symbol);
    if (!move) {
      return false;
    }

    if (move.axis === currentAxis) {
      if (usedOnAxis.has(move.symbol)) {
        return false;
      }
      usedOnAxis.add(move.symbol);
    } else {
      currentAxis = move.axis;
      usedOnAxis.clear();
      usedOnAxis.add(move.symbol);
    }
  }

  return true;
}

function generatePyraminxScramble(spec: PyraminxScrambleSpec, rng: () => number): string {
  const result: string[] = [];
  let prevLayer: string | null = null;

  for (let i = 0; i < spec.layerLength; i += 1) {
    const candidates = spec.layers.filter((layer) => layer !== prevLayer);
    const layer = candidates[pickIndex(candidates.length, rng)];
    const modifier = spec.modifiers[pickIndex(spec.modifiers.length, rng)];
    result.push(`${layer}${modifier}`);
    prevLayer = layer;
  }

  // Each tip is independently omitted or turned once clockwise/counterclockwise.
  for (const tip of spec.tips) {
    const choice = pickIndex(spec.modifiers.length + 1, rng);
    if (choice > 0) {
      const modifier = spec.modifiers[choice - 1];
      result.push(`${tip}${modifier}`);
    }
  }

  return result.join(' ');
}

function isValidPyraminxScramble(spec: PyraminxScrambleSpec, tokens: readonly string[]): boolean {
  if (tokens.length < spec.layerLength || tokens.length > spec.layerLength + spec.tips.length) {
    return false;
  }

  const allowedLayers = new Set<string>(spec.layers);
  const allowedTips = new Set<string>(spec.tips);
  const allowedModifiers = new Set<string>(spec.modifiers);

  let prevLayer: string | null = null;
  for (let i = 0; i < spec.layerLength; i += 1) {
    const parsed = parseToken(tokens[i]);
    if (!parsed || !allowedLayers.has(parsed.symbol) || !allowedModifiers.has(parsed.modifier)) {
      return false;
    }
    if (parsed.symbol === prevLayer) {
      return false;
    }
    prevLayer = parsed.symbol;
  }

  const seenTips = new Set<string>();
  for (let i = spec.layerLength; i < tokens.length; i += 1) {
    const parsed = parseToken(tokens[i]);
    if (!parsed || !allowedTips.has(parsed.symbol) || !allowedModifiers.has(parsed.modifier)) {
      return false;
    }
    if (seenTips.has(parsed.symbol)) {
      return false;
    }
    seenTips.add(parsed.symbol);
  }

  return true;
}

/**
 * Generates an algorithmic scramble tailored to the given puzzle.
 * - `2x2`: 10 moves over {U, R, F}, no consecutive duplicate face.
 * - `3x3`: 20 moves over {U, D, L, R, F, B}, grouped by axis to avoid immediate and commuting redundancies.
 * - `4x4` / `5x5`: 40 / 60 moves over faces + wide turns {Uw, Dw, Lw, Rw, Fw, Bw}, grouped by axis.
 * - `pyraminx`: 10 layer moves {U, R, L, B} + 0-4 tip turns {u, r, l, b} with '' or "'", no '2'.
 * Accepts an injectable `rng` for deterministic Jest tests.
 */
export function generateScramble(puzzleId: string, rng: () => number = Math.random): string {
  const spec = getScrambleSpec(puzzleId);
  if (spec.kind === 'pyraminx') {
    return generatePyraminxScramble(spec, rng);
  }
  return generateAxisCubeScramble(spec, rng);
}

/**
 * Validates that a scramble string conforms to the notation and anti-redundancy rules of `puzzleId`.
 */
export function isValidScramble(puzzleId: string, scramble: string): boolean {
  const trimmed = scramble.trim();
  if (trimmed.length === 0) {
    return false;
  }

  const tokens = trimmed.split(/\s+/);
  const spec = getScrambleSpec(puzzleId);
  if (spec.kind === 'pyraminx') {
    return isValidPyraminxScramble(spec, tokens);
  }
  return isValidAxisCubeScramble(spec, tokens);
}

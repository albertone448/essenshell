const MODIFIERS = ['', "'", '2'] as const;

interface FaceSpec {
  face: string;
  axis: number;
}

interface ScrambleRule {
  length: number;
  faces: readonly FaceSpec[];
}

const SCRAMBLE_RULES: Record<string, ScrambleRule> = {
  '3x3': {
    length: 20,
    faces: [
      { face: 'U', axis: 0 },
      { face: 'D', axis: 0 },
      { face: 'L', axis: 1 },
      { face: 'R', axis: 1 },
      { face: 'F', axis: 2 },
      { face: 'B', axis: 2 },
    ],
  },
  // 2x2 only uses three orthogonal faces (U, R, F) because opposite faces are equivalent up to cube rotation.
  '2x2': {
    length: 10,
    faces: [
      { face: 'U', axis: 0 },
      { face: 'R', axis: 1 },
      { face: 'F', axis: 2 },
    ],
  },
};

function pickIndex(length: number, rng: () => number): number {
  const raw = rng();
  const clamped = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 0.999999999999) : 0;
  return Math.floor(clamped * length);
}

/**
 * Generates an algorithmic scramble for the given puzzle ID.
 * Avoids consecutive duplicate faces (e.g. R R') and commuting same-axis redundancies (e.g. R L R').
 */
export function generateScramble(puzzleId: string, rng: () => number = Math.random): string {
  const rule = SCRAMBLE_RULES[puzzleId] ?? SCRAMBLE_RULES['3x3'];
  const moves: string[] = [];

  let currentAxis: number | null = null;
  let usedFacesInAxis = new Set<string>();

  for (let i = 0; i < rule.length; i += 1) {
    const candidates = rule.faces.filter((spec) => {
      if (spec.axis === currentAxis) {
        return !usedFacesInAxis.has(spec.face);
      }
      return true;
    });

    const chosen = candidates[pickIndex(candidates.length, rng)];
    const modifier = MODIFIERS[pickIndex(MODIFIERS.length, rng)];
    moves.push(`${chosen.face}${modifier}`);

    if (chosen.axis === currentAxis) {
      usedFacesInAxis.add(chosen.face);
    } else {
      currentAxis = chosen.axis;
      usedFacesInAxis = new Set([chosen.face]);
    }
  }

  return moves.join(' ');
}

/** Validates that a scramble matches the configured length and has no redundant face or axis sequences. */
export function isValidScramble(puzzleId: string, scramble: string): boolean {
  const rule = SCRAMBLE_RULES[puzzleId] ?? SCRAMBLE_RULES['3x3'];
  const tokens = scramble.trim().split(/\s+/).filter(Boolean);
  if (tokens.length !== rule.length) {
    return false;
  }

  const faceAxisMap = new Map<string, number>(rule.faces.map((f) => [f.face, f.axis]));
  let currentAxis: number | null = null;
  let usedFacesInAxis = new Set<string>();

  for (const token of tokens) {
    const face = token[0];
    const modifier = token.slice(1);
    const axis = faceAxisMap.get(face);
    if (axis === undefined) {
      return false;
    }
    if (modifier !== '' && modifier !== "'" && modifier !== '2') {
      return false;
    }
    if (axis === currentAxis) {
      if (usedFacesInAxis.has(face)) {
        return false;
      }
      usedFacesInAxis.add(face);
    } else {
      currentAxis = axis;
      usedFacesInAxis = new Set([face]);
    }
  }

  return true;
}

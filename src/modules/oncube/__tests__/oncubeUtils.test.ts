import { generateScramble, isValidScramble } from '@/modules/oncube/utils/scrambleUtils';
import { computeAo5Ms, computeMo3Ms, computePbMs } from '@/modules/oncube/utils/statsUtils';
import { formatOnCubeHomeSummary } from '@/modules/oncube/utils/summaryUtils';
import { formatDurationMs, formatRelativeTimeEs } from '@/modules/oncube/utils/timeFormatUtils';

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe('OnCube scrambleUtils', () => {
  it('generates deterministic, valid 20-move 3x3 scrambles without face or axis redundancies', () => {
    const first = generateScramble('3x3', createSeededRng(42));
    const second = generateScramble('3x3', createSeededRng(42));

    expect(first).toBe(second);
    expect(first.split(' ')).toHaveLength(20);
    expect(isValidScramble('3x3', first)).toBe(true);

    const rng = createSeededRng(123456);
    for (let i = 0; i < 100; i += 1) {
      const scramble = generateScramble('3x3', rng);
      expect(isValidScramble('3x3', scramble)).toBe(true);
    }
  });

  it('generates valid 10-move 2x2 scrambles restricted to U, R, F', () => {
    const rng = createSeededRng(987654);
    for (let i = 0; i < 100; i += 1) {
      const scramble = generateScramble('2x2', rng);
      const moves = scramble.split(' ');
      expect(moves).toHaveLength(10);
      expect(isValidScramble('2x2', scramble)).toBe(true);
      for (const move of moves) {
        expect(['U', 'R', 'F']).toContain(move[0]);
      }
    }
  });

  it('rejects redundant and malformed scrambles in isValidScramble', () => {
    // Consecutive same face (R R')
    expect(isValidScramble('3x3', "R R' U F D L B U2 R2 F' D2 L' B2 U R F D L B U")).toBe(false);

    // Commuting same-axis redundancy (R L R')
    expect(isValidScramble('3x3', "R L R' U F D L B U2 R2 F' D2 L' B2 U R F D L B")).toBe(false);

    // Wrong length
    expect(isValidScramble('3x3', 'R U F')).toBe(false);

    // Invalid face for 2x2 (D not allowed)
    expect(isValidScramble('2x2', "U R F D U' R2 F' U R F")).toBe(false);

    // Invalid modifier
    expect(isValidScramble('2x2', "U3 R F U' R2 F' U R F U")).toBe(false);
  });

  it('falls back safely to 3x3 rules for unknown future puzzle IDs', () => {
    const scramble = generateScramble('future-cube', createSeededRng(7));
    expect(scramble.split(' ')).toHaveLength(20);
    expect(isValidScramble('future-cube', scramble)).toBe(true);
  });
});

describe('OnCube statsUtils', () => {
  it('computes PB ignoring empty arrays and non-positive values', () => {
    expect(computePbMs([])).toBeNull();
    expect(computePbMs([0, -100])).toBeNull();
    expect(computePbMs([24100, 18950, 21450])).toBe(18950);
  });

  it('computes Ao5 from the 5 most recent solves dropping fastest and slowest', () => {
    expect(computeAo5Ms([10000, 11000, 12000, 13000])).toBeNull();

    // Newest 5: [20000, 15000, 30000, 18000, 22000]; 6th (5000) must be ignored.
    // Sorted: [15000, 18000, 20000, 22000, 30000] -> avg(18000, 20000, 22000) = 20000.
    expect(computeAo5Ms([20000, 15000, 30000, 18000, 22000, 5000])).toBe(20000);

    // Handles ties on min/max: drops only one copy of min and one of max.
    // Sorted: [10000, 10000, 12000, 15000, 15000] -> avg(10000, 12000, 15000) = 12333.
    expect(computeAo5Ms([10000, 15000, 10000, 12000, 15000])).toBe(12333);
  });

  it('computes Mo3 as the simple mean of the 3 most recent solves', () => {
    expect(computeMo3Ms([10000, 12000])).toBeNull();
    // 4th solve (99999) must be ignored.
    expect(computeMo3Ms([10000, 12000, 14000, 99999])).toBe(12000);
    expect(computeMo3Ms([10001, 10001, 10002])).toBe(10001);
  });
});

describe('OnCube timeFormatUtils & summaryUtils', () => {
  it('formats durations below and above one minute using centiseconds', () => {
    expect(formatDurationMs(0)).toBe('0.00');
    expect(formatDurationMs(850)).toBe('0.85');
    expect(formatDurationMs(21459)).toBe('21.45');
    expect(formatDurationMs(21459, { unit: true })).toBe('21.45 s');
    expect(formatDurationMs(59999)).toBe('59.99');
    expect(formatDurationMs(60000)).toBe('1:00.00');
    expect(formatDurationMs(64829, { unit: true })).toBe('1:04.82');
  });

  it('formats relative timestamps in Spanish', () => {
    const now = Date.parse('2026-12-06T18:00:00Z');
    expect(formatRelativeTimeEs('2026-12-06T17:59:30Z', now)).toBe('hace un momento');
    expect(formatRelativeTimeEs('2026-12-06T18:05:00Z', now)).toBe('hace un momento');
    expect(formatRelativeTimeEs('2026-12-06T17:45:00Z', now)).toBe('hace 15 min');
    expect(formatRelativeTimeEs('2026-12-06T15:00:00Z', now)).toBe('hace 3 h');
    expect(formatRelativeTimeEs('2026-12-05T18:00:00Z', now)).toBe('ayer');
    expect(formatRelativeTimeEs('2026-12-03T18:00:00Z', now)).toBe('hace 3 días');
    expect(formatRelativeTimeEs('2026-11-28T18:00:00Z', now)).toBe('hace 1 semana');
    expect(formatRelativeTimeEs('2026-11-20T18:00:00Z', now)).toBe('hace 2 semanas');
    expect(formatRelativeTimeEs('2026-11-01T18:00:00Z', now)).toBe('hace 1 mes');
    expect(formatRelativeTimeEs('2026-09-01T18:00:00Z', now)).toBe('hace 3 meses');
    expect(formatRelativeTimeEs('2025-11-01T18:00:00Z', now)).toBe('hace 1 año');
  });

  it('formats the OnCube Home summary for empty and populated states', () => {
    const now = Date.parse('2026-12-06T18:00:00Z');

    expect(formatOnCubeHomeSummary(null, now)).toEqual({
      text: 'Sin tiempos aún',
      tone: 'muted',
    });

    expect(
      formatOnCubeHomeSummary(
        {
          puzzle_id: '3x3',
          puzzle_name: '3x3',
          duration_ms: 21450,
          created_at: '2026-12-03T18:00:00Z',
        },
        now,
      ),
    ).toEqual({
      text: '3x3 · 21.45 s · hace 3 días',
      tone: 'default',
    });

    expect(
      formatOnCubeHomeSummary(
        {
          puzzle_id: '3x3',
          puzzle_name: '3x3',
          duration_ms: 64820,
          created_at: '2026-12-05T18:00:00Z',
        },
        now,
      ),
    ).toEqual({
      text: '3x3 · 1:04.82 · ayer',
      tone: 'default',
    });
  });
});

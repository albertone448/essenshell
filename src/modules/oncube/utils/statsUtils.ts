/** Returns the minimum positive duration in milliseconds, or null if empty. */
export function computePbMs(durationsMs: readonly number[]): number | null {
  let best: number | null = null;
  for (const value of durationsMs) {
    if (!Number.isFinite(value) || value <= 0) {
      continue;
    }
    if (best === null || value < best) {
      best = value;
    }
  }
  return best;
}

/**
 * Computes Average of 5 (Ao5) from the 5 most recent solves (newest first):
 * drops the single fastest and single slowest times and averages the middle 3.
 */
export function computeAo5Ms(recentDurationsNewestFirst: readonly number[]): number | null {
  if (recentDurationsNewestFirst.length < 5) {
    return null;
  }

  const sample = recentDurationsNewestFirst.slice(0, 5);
  if (sample.some((value) => !Number.isFinite(value) || value <= 0)) {
    return null;
  }

  const sorted = [...sample].sort((a, b) => a - b);
  const middleSum = sorted[1] + sorted[2] + sorted[3];
  return Math.round(middleSum / 3);
}

/**
 * Computes Mean of 3 (Mo3) from the 3 most recent solves (newest first):
 * simple arithmetic mean of the last 3 times.
 */
export function computeMo3Ms(recentDurationsNewestFirst: readonly number[]): number | null {
  if (recentDurationsNewestFirst.length < 3) {
    return null;
  }

  const sample = recentDurationsNewestFirst.slice(0, 3);
  if (sample.some((value) => !Number.isFinite(value) || value <= 0)) {
    return null;
  }

  return Math.round((sample[0] + sample[1] + sample[2]) / 3);
}

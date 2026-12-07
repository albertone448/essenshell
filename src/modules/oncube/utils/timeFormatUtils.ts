export interface FormatDurationOptions {
  /** Appends ' s' for sub-minute times (e.g. '21.45 s'). Minute+ times stay as 'm:ss.cc'. */
  unit?: boolean;
}

/**
 * Formats milliseconds into standard cubing notation:
 * - Under 1 minute: `ss.cc` (or `ss.cc s` when `unit: true`)
 * - 1 minute or more: `m:ss.cc`
 * Uses floor to centiseconds so 59999 ms renders as `59.99` without rolling into `0:60.00`.
 */
export function formatDurationMs(durationMs: number, options: FormatDurationOptions = {}): string {
  const safeMs = Number.isFinite(durationMs) && durationMs > 0 ? durationMs : 0;
  const totalCentis = Math.floor(safeMs / 10);
  const centis = totalCentis % 100;
  const totalSeconds = Math.floor(totalCentis / 100);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);

  const centisStr = String(centis).padStart(2, '0');

  if (minutes > 0) {
    const secondsStr = String(seconds).padStart(2, '0');
    return `${minutes}:${secondsStr}.${centisStr}`;
  }

  const base = `${seconds}.${centisStr}`;
  return options.unit ? `${base} s` : base;
}

/** Formats an ISO timestamp as a concise Spanish relative time string. */
export function formatRelativeTimeEs(isoDate: string, nowMs: number = Date.now()): string {
  const targetMs = Date.parse(isoDate);
  if (!Number.isFinite(targetMs)) {
    return 'hace un momento';
  }

  const diffSeconds = Math.floor((nowMs - targetMs) / 1000);
  if (diffSeconds < 60) {
    return 'hace un momento';
  }

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `hace ${diffMinutes} min`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `hace ${diffHours} h`;
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) {
    return 'ayer';
  }
  if (diffDays < 7) {
    return `hace ${diffDays} días`;
  }

  const diffWeeks = Math.floor(diffDays / 7);
  if (diffDays < 30) {
    return diffWeeks === 1 ? 'hace 1 semana' : `hace ${diffWeeks} semanas`;
  }

  const diffMonths = Math.floor(diffDays / 30);
  if (diffDays < 365) {
    return diffMonths === 1 ? 'hace 1 mes' : `hace ${diffMonths} meses`;
  }

  const diffYears = Math.floor(diffDays / 365);
  return diffYears === 1 ? 'hace 1 año' : `hace ${diffYears} años`;
}

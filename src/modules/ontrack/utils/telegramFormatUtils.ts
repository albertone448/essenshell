export interface OnTrackTelegramFormatInput {
  kind: 'task' | 'event';
  title: string;
  dueDate: string | null;
  dueTime: string | null;
  todayIso: string;
  typeName?: string | null;
  subscriptionName?: string | null;
  notes?: string | null;
}

export interface FormattedOnTrackTelegramMessage {
  html: string;
  plainText: string;
}

const MONTHS_SHORT_ES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

const WEEKDAYS_SHORT_ES = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

const URL_REGEX = /https?:\/\/[^\s<>"]+/gi;
const MAX_NOTE_PREVIEW_LENGTH = 180;

/** Escapes special HTML characters for Telegram parse_mode=HTML (including quotes for href). */
export function escapeTelegramHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function addDaysIso(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(dt.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatTime12hEs(dueTime: string | null): string | null {
  if (!dueTime) {
    return null;
  }
  const parts = dueTime.split(':').map(Number);
  const h = parts[0];
  const m = parts[1];
  if (Number.isNaN(h) || Number.isNaN(m)) {
    return null;
  }
  const period = h >= 12 ? 'p. m.' : 'a. m.';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

function formatCalendarDateEs(isoDate: string, todayIso: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const [todayY] = todayIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const weekday = WEEKDAYS_SHORT_ES[dt.getUTCDay()];
  const monthName = MONTHS_SHORT_ES[(m || 1) - 1] ?? '';
  const base = `${weekday} ${d} ${monthName}`;
  return y !== todayY ? `${base} ${y}` : base;
}

function stripTrailingPunctuation(rawUrl: string): string {
  return rawUrl.replace(/[.,);:!?]+$/g, '');
}

function extractNotesAndFirstUrl(notes: string | null | undefined): {
  notePreview: string | null;
  firstUrl: string | null;
} {
  if (!notes) {
    return { notePreview: null, firstUrl: null };
  }

  let firstUrl: string | null = null;
  const withoutUrls = notes.replace(URL_REGEX, (match) => {
    const cleaned = stripTrailingPunctuation(match);
    if (!firstUrl && /^https?:\/\//i.test(cleaned)) {
      firstUrl = cleaned;
    }
    return '';
  });

  const normalized = withoutUrls
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join(' · ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!normalized) {
    return { notePreview: null, firstUrl };
  }

  const truncated =
    normalized.length > MAX_NOTE_PREVIEW_LENGTH
      ? `${normalized.slice(0, MAX_NOTE_PREVIEW_LENGTH - 1).trimEnd()}…`
      : normalized;

  return { notePreview: truncated, firstUrl };
}

/**
 * Formats an OnTrack Telegram notification as a structured HTML card with an indented <blockquote>
 * and a clean plain-text fallback (no raw HTML tags).
 */
export function formatOnTrackTelegramNotification(
  input: OnTrackTelegramFormatInput,
): FormattedOnTrackTelegramMessage {
  const isOverdue =
    input.kind === 'task' && input.dueDate !== null && input.dueDate < input.todayIso;
  const tomorrowIso = addDaysIso(input.todayIso, 1);
  const yesterdayIso = addDaysIso(input.todayIso, -1);

  // 1. Header line
  let headerHtml = '<b>[OnTrack]</b>';
  let headerPlain = '[OnTrack]';
  if (isOverdue) {
    headerHtml = '<b>[OnTrack]</b> · <b>Atrasada</b>';
    headerPlain = '[OnTrack] · Atrasada';
  } else if (input.kind === 'event') {
    headerHtml = '<b>[OnTrack]</b> · <b>Evento</b>';
    headerPlain = '[OnTrack] · Evento';
  }

  // 2. Title line
  const cleanTitle = input.title.trim() || 'Recordatorio';
  const titleHtml = `<b>${escapeTelegramHtml(cleanTitle)}</b>`;

  // 3. Blockquote lines: moment, metadata, notes, link
  const timeLabel = formatTime12hEs(input.dueTime);
  let momentLine: string;

  if (!input.dueDate) {
    momentLine = timeLabel ? `Sin fecha · ${timeLabel}` : 'Sin fecha';
  } else if (isOverdue) {
    const datePart =
      input.dueDate === yesterdayIso ? 'Ayer' : formatCalendarDateEs(input.dueDate, input.todayIso);
    momentLine = timeLabel ? `Vencía: ${datePart} · ${timeLabel}` : `Vencía: ${datePart}`;
  } else if (input.dueDate === input.todayIso) {
    momentLine = `Hoy · ${timeLabel ?? 'Todo el día'}`;
  } else if (input.dueDate === tomorrowIso) {
    momentLine = `Mañana · ${timeLabel ?? 'Todo el día'}`;
  } else {
    momentLine = `${formatCalendarDateEs(input.dueDate, input.todayIso)} · ${timeLabel ?? 'Todo el día'}`;
  }

  const quoteHtmlLines: string[] = [escapeTelegramHtml(momentLine)];
  const quotePlainLines: string[] = [momentLine];

  const metaParts: string[] = [];
  if (input.typeName && input.typeName.trim()) {
    metaParts.push(`Tipo: ${input.typeName.trim()}`);
  }
  if (input.subscriptionName && input.subscriptionName.trim()) {
    metaParts.push(input.subscriptionName.trim());
  }
  if (metaParts.length > 0) {
    const metaLine = metaParts.join(' · ');
    quoteHtmlLines.push(escapeTelegramHtml(metaLine));
    quotePlainLines.push(metaLine);
  }

  const { notePreview, firstUrl } = extractNotesAndFirstUrl(input.notes);
  if (notePreview) {
    quoteHtmlLines.push(escapeTelegramHtml(notePreview));
    quotePlainLines.push(notePreview);
  }
  if (firstUrl) {
    quoteHtmlLines.push(`<a href="${escapeTelegramHtml(firstUrl)}">Abrir enlace</a>`);
    quotePlainLines.push(`Enlace: ${firstUrl}`);
  }

  const html = `${titleHtml}\n<blockquote>${quoteHtmlLines.join('\n')}</blockquote>\n${headerHtml}`;
  const plainText = `${cleanTitle}\n${quotePlainLines.join('\n')}\n${headerPlain}`;

  return { html, plainText };
}

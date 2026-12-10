import {
  type OnTrackCadence,
  type OnTrackCategoryColor,
  type OnTrackItemKind,
} from '@/modules/ontrack/types';

export interface DailyDigestRawItem {
  id: string;
  kind: OnTrackItemKind;
  title: string;
  due_date: string | null;
  due_time: string | null;
  cadence: OnTrackCadence;
  is_daily: boolean;
  status: string;
  type_id: string | null;
}

export interface DailyDigestTypeInfo {
  id: string;
  name: string;
  color: OnTrackCategoryColor;
}

export interface DailyDigestEntry {
  id: string;
  kind: OnTrackItemKind;
  title: string;
  dueDate: string;
  dueTime: string | null;
  cadence: OnTrackCadence;
  typeName: string | null;
  typeColor: OnTrackCategoryColor | null;
}

export interface OnTrackDailyDigest {
  todayIso: string;
  overdue: DailyDigestEntry[];
  today: DailyDigestEntry[];
  todayRoutines: DailyDigestEntry[];
  isEmpty: boolean;
}

export interface RenderedDailyEmail {
  subject: string;
  htmlContent: string;
  textContent: string;
}

const WEEKDAYS_ES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MONTHS_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const CATEGORY_LIGHT_PALETTE: Record<
  OnTrackCategoryColor,
  { strong: string; muted: string; tint: string }
> = {
  verde: { strong: '#3A7D5C', muted: '#B2CABB', tint: '#E5EBE3' },
  turquesa: { strong: '#1E8590', muted: '#A8CECF', tint: '#E1ECE9' },
  azul: { strong: '#2F6DB5', muted: '#AEC4DD', tint: '#E3E9ED' },
  indigo: { strong: '#5A5FC8', muted: '#BEBFE4', tint: '#E9E7F0' },
  violeta: { strong: '#8A4FB8', muted: '#D1B9DE', tint: '#EEE5EE' },
  rosa: { strong: '#C04A84', muted: '#E5B7CA', tint: '#F5E5E7' },
  rojo: { strong: '#C0453A', muted: '#E5B5AE', tint: '#F5E4DF' },
  naranja: { strong: '#C2671E', muted: '#E6C2A3', tint: '#F5E8DB' },
  ocre: { strong: '#A07A12', muted: '#D9C99F', tint: '#F1EBDA' },
  pizarra: { strong: '#5C6A73', muted: '#BFC3C4', tint: '#E9E9E5' },
};

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function normalizeHHMM(time: string | null): string | null {
  if (!time) return null;
  const m = /^(\d{1,2}):(\d{2})/.exec(time.trim());
  if (!m) return null;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

function formatTime12h(time: string | null): string {
  const hhmm = normalizeHHMM(time);
  if (!hhmm) return 'Todo el día';
  const [hStr, mStr] = hhmm.split(':');
  const h24 = Number(hStr);
  const period = h24 >= 12 ? 'p. m.' : 'a. m.';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mStr} ${period}`;
}

function formatLongDateEs(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const weekday = WEEKDAYS_ES[utc.getUTCDay()] ?? '';
  const month = MONTHS_ES[utc.getUTCMonth()] ?? '';
  return `${weekday}, ${d} de ${month} de ${y}`;
}

function formatShortDateEs(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const month = MONTHS_ES[(m || 1) - 1] ?? '';
  return `${d} de ${month.slice(0, 3)}${y ? '' : ''}`;
}

function compareDayEntries(a: DailyDigestEntry, b: DailyDigestEntry): number {
  const timeA = normalizeHHMM(a.dueTime);
  const timeB = normalizeHHMM(b.dueTime);
  if (timeA && !timeB) return -1;
  if (!timeA && timeB) return 1;
  if (timeA && timeB && timeA !== timeB) return timeA.localeCompare(timeB);

  if (a.cadence !== b.cadence) {
    return a.cadence === 'punctual' ? -1 : 1;
  }

  return a.title.localeCompare(b.title, 'es');
}

/**
 * Selects and sorts OnTrack items for the daily email digest:
 * - Excludes daily tasks (`kind === 'task' && is_daily`) so repetitive every-day items do not add noise.
 * - Overdue: pending non-daily TASKS with due_date < todayIso (excludes past events).
 * - Today: pending punctual tasks and events with due_date === todayIso.
 * - Today routines: pending non-daily routine (weekly) tasks with due_date === todayIso, rendered separately below.
 */
export function buildOnTrackDailyDigest(
  items: readonly DailyDigestRawItem[],
  typesById: ReadonlyMap<string, DailyDigestTypeInfo>,
  todayIso: string,
): OnTrackDailyDigest {
  const overdue: DailyDigestEntry[] = [];
  const today: DailyDigestEntry[] = [];
  const todayRoutines: DailyDigestEntry[] = [];

  for (const item of items) {
    if (item.status !== 'pending' || !item.due_date) {
      continue;
    }

    if (item.kind === 'task' && item.is_daily) {
      continue;
    }

    const typeInfo = item.type_id ? typesById.get(item.type_id) : undefined;
    const entry: DailyDigestEntry = {
      id: item.id,
      kind: item.kind,
      title: item.title,
      dueDate: item.due_date,
      dueTime: normalizeHHMM(item.due_time),
      cadence: item.cadence,
      typeName: typeInfo?.name ?? null,
      typeColor: typeInfo?.color ?? null,
    };

    if (item.due_date < todayIso) {
      if (item.kind === 'task') {
        overdue.push(entry);
      }
      continue;
    }

    if (item.due_date === todayIso) {
      if (item.kind === 'task' && item.cadence === 'routine') {
        todayRoutines.push(entry);
      } else {
        today.push(entry);
      }
    }
  }

  overdue.sort((a, b) => {
    const dateCmp = a.dueDate.localeCompare(b.dueDate);
    return dateCmp !== 0 ? dateCmp : compareDayEntries(a, b);
  });

  today.sort(compareDayEntries);
  todayRoutines.sort(compareDayEntries);

  return {
    todayIso,
    overdue,
    today,
    todayRoutines,
    isEmpty: overdue.length === 0 && today.length === 0 && todayRoutines.length === 0,
  };
}

function getIndicatorColor(entry: DailyDigestEntry): {
  accent: string;
  pillBg: string;
  pillText: string;
} {
  if (entry.typeColor && CATEGORY_LIGHT_PALETTE[entry.typeColor]) {
    const palette = CATEGORY_LIGHT_PALETTE[entry.typeColor];
    return {
      accent: entry.cadence === 'punctual' ? palette.strong : palette.muted,
      pillBg: palette.tint,
      pillText: palette.strong,
    };
  }
  return {
    accent: entry.cadence === 'punctual' ? '#1F4A35' : '#9CC3A7',
    pillBg: '#EEF2EE',
    pillText: '#1F4A35',
  };
}

/**
 * Renders the Essenshell-branded HTML and plain-text daily OnTrack summary email.
 */
export function renderOnTrackDailyEmail(params: {
  digest: OnTrackDailyDigest;
  defaultAlertTime: string;
  appUrl?: string;
}): RenderedDailyEmail {
  const { digest, defaultAlertTime, appUrl = 'https://essenshell.vercel.app' } = params;
  const dateHeading = formatLongDateEs(digest.todayIso);
  const standardTimeLabel = formatTime12h(defaultAlertTime || '07:00');

  const totalPending = digest.overdue.length + digest.today.length + digest.todayRoutines.length;
  const subject = digest.isEmpty
    ? `Essenshell · OnTrack: Estás al día (${formatShortDateEs(digest.todayIso)})`
    : `Essenshell · OnTrack: ${totalPending} ${totalPending === 1 ? 'pendiente' : 'pendientes'} para hoy`;

  // Plain text version
  const textLines: string[] = [`Essenshell · OnTrack · Resumen diario`, dateHeading, ''];
  if (digest.isEmpty) {
    textLines.push('De momento no hay nada programado para hoy. Estás al día.');
  } else {
    if (digest.overdue.length > 0) {
      textLines.push(`ATRASADAS (${digest.overdue.length})`);
      for (const item of digest.overdue) {
        const typeSuffix = item.typeName ? ` · ${item.typeName}` : '';
        textLines.push(`- ${item.title} (${formatShortDateEs(item.dueDate)}${typeSuffix})`);
      }
      textLines.push('');
    }
    if (digest.today.length > 0) {
      textLines.push(`PARA HOY (${digest.today.length})`);
      for (const item of digest.today) {
        const kindLabel = item.kind === 'task' ? 'Tarea' : 'Evento';
        const typeSuffix = item.typeName ? ` · ${item.typeName}` : '';
        textLines.push(
          `- ${item.title} [${kindLabel} · ${formatTime12h(item.dueTime)}${typeSuffix}]`,
        );
      }
      if (digest.todayRoutines.length > 0) {
        textLines.push('');
      }
    }
    if (digest.todayRoutines.length > 0) {
      textLines.push(`RUTINAS DE HOY (${digest.todayRoutines.length})`);
      for (const item of digest.todayRoutines) {
        const typeSuffix = item.typeName ? ` · ${item.typeName}` : '';
        textLines.push(`- ${item.title} [${formatTime12h(item.dueTime)}${typeSuffix}]`);
      }
    }
  }
  textLines.push('', `Abrir Essenshell: ${appUrl}`);
  textLines.push(`Resumen diario configurado a las ${standardTimeLabel} en Ajustes.`);

  // HTML sections
  const overdueHtml =
    digest.overdue.length > 0
      ? `
      <tr>
        <td style="padding:20px 24px 8px 24px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FEF3F2;border:1px solid #FECDCA;border-radius:10px;">
            <tr>
              <td style="padding:12px 16px 6px 16px;font-size:12px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;color:#B42318;">
                Atrasadas (${digest.overdue.length})
              </td>
            </tr>
            ${digest.overdue
              .map((item) => {
                const typeBadge = item.typeName
                  ? `<span style="display:inline-block;padding:2px 8px;border-radius:999px;background-color:#FEE4E2;color:#B42318;font-size:11px;font-weight:600;">${escapeHtml(item.typeName)}</span>`
                  : '';
                return `
            <tr>
              <td style="padding:8px 16px 10px 16px;border-top:1px solid #FEE4E2;">
                <div style="font-size:14px;font-weight:600;color:#111C16;line-height:20px;">${escapeHtml(item.title)}</div>
                <div style="margin-top:4px;font-size:12px;color:#B42318;line-height:18px;">
                  Vencida el ${escapeHtml(formatShortDateEs(item.dueDate))} ${typeBadge}
                </div>
              </td>
            </tr>`;
              })
              .join('')}
          </table>
        </td>
      </tr>`
      : '';

  const todayHtml =
    digest.today.length > 0
      ? `
      <tr>
        <td style="padding:20px 24px 8px 24px;">
          <div style="font-size:12px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;color:#4A5D52;margin-bottom:10px;">
            Para hoy (${digest.today.length})
          </div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-spacing:0 8px;">
            ${digest.today
              .map((item) => {
                const { accent, pillBg, pillText } = getIndicatorColor(item);
                const titleWeight = item.cadence === 'punctual' ? '600' : '400';
                const titleColor = item.cadence === 'punctual' ? '#111C16' : '#4A5D52';
                const kindLabel = item.kind === 'task' ? 'Tarea' : 'Evento';
                const timeLabel = formatTime12h(item.dueTime);
                const typePill = item.typeName
                  ? `<span style="display:inline-block;padding:2px 8px;border-radius:999px;background-color:${pillBg};color:${pillText};font-size:11px;font-weight:600;margin-right:6px;">${escapeHtml(item.typeName)}</span>`
                  : '';
                return `
            <tr>
              <td style="background-color:#FAF8F3;border:1px solid #E2DDD2;border-left:4px solid ${accent};border-radius:10px;padding:12px 14px;">
                <div style="font-size:14px;font-weight:${titleWeight};color:${titleColor};line-height:20px;">
                  ${escapeHtml(item.title)}
                </div>
                <div style="margin-top:6px;font-size:12px;color:#5A6B60;line-height:18px;">
                  ${typePill}<span>${kindLabel} · ${escapeHtml(timeLabel)}</span>
                </div>
              </td>
            </tr>`;
              })
              .join('')}
          </table>
        </td>
      </tr>`
      : '';

  const routinesHtml =
    digest.todayRoutines.length > 0
      ? `
      <tr>
        <td style="padding:${digest.overdue.length > 0 || digest.today.length > 0 ? '14px' : '20px'} 24px 8px 24px;">
          ${
            digest.overdue.length > 0 || digest.today.length > 0
              ? '<div style="border-top:1px solid #ECE6D8;margin-bottom:14px;"></div>'
              : ''
          }
          <div style="font-size:11px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;color:#6E7D73;margin-bottom:8px;">
            Rutinas de hoy (${digest.todayRoutines.length})
          </div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-spacing:0 6px;">
            ${digest.todayRoutines
              .map((item) => {
                const { accent, pillBg, pillText } = getIndicatorColor(item);
                const timeLabel = formatTime12h(item.dueTime);
                const typePill = item.typeName
                  ? `<span style="display:inline-block;padding:2px 8px;border-radius:999px;background-color:${pillBg};color:${pillText};font-size:11px;font-weight:600;margin-right:6px;">${escapeHtml(item.typeName)}</span>`
                  : '';
                return `
            <tr>
              <td style="background-color:#F6F2E9;border:1px solid #E8E2D5;border-left:3px solid ${accent};border-radius:8px;padding:10px 12px;">
                <div style="font-size:13px;font-weight:400;color:#4A5D52;line-height:19px;">
                  ${escapeHtml(item.title)}
                </div>
                <div style="margin-top:4px;font-size:11px;color:#6E7D73;line-height:16px;">
                  ${typePill}<span>Rutina · ${escapeHtml(timeLabel)}</span>
                </div>
              </td>
            </tr>`;
              })
              .join('')}
          </table>
        </td>
      </tr>`
      : '';

  const emptyHtml = digest.isEmpty
    ? `
      <tr>
        <td style="padding:24px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F6F2E9;border:1px solid #E2DDD2;border-radius:12px;">
            <tr>
              <td style="padding:24px 20px;text-align:center;">
                <div style="font-size:16px;font-weight:600;color:#1F4A35;line-height:24px;">
                  De momento no hay nada programado para hoy.
                </div>
                <div style="margin-top:4px;font-size:14px;color:#4A5D52;line-height:20px;">
                  Estás al día.
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>`
    : '';

  const htmlContent = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F6F2E9;font-family:'Manrope',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111C16;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F6F2E9;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #E2DDD2;border-radius:14px;overflow:hidden;">
            <tr>
              <td style="background-color:#1F4A35;padding:22px 24px;">
                <div style="font-size:20px;font-weight:700;color:#F6F2E9;letter-spacing:-0.3px;">Essenshell</div>
                <div style="margin-top:4px;font-size:13px;font-weight:600;color:#9CC3A7;">OnTrack · Resumen diario</div>
                <div style="margin-top:6px;font-size:13px;color:#E5EBE3;">${escapeHtml(dateHeading)}</div>
              </td>
            </tr>
            ${overdueHtml}
            ${todayHtml}
            ${routinesHtml}
            ${emptyHtml}
            <tr>
              <td style="padding:20px 24px 24px 24px;text-align:center;">
                <a href="${escapeHtml(appUrl)}" style="display:inline-block;background-color:#1F4A35;color:#F6F2E9;text-decoration:none;font-size:14px;font-weight:600;padding:12px 22px;border-radius:10px;">
                  Abrir Essenshell
                </a>
                <div style="margin-top:14px;font-size:12px;color:#6E7D73;line-height:18px;">
                  Enviado a tu hora estándar (${escapeHtml(standardTimeLabel)}) según tu configuración en Ajustes.
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return {
    subject,
    htmlContent,
    textContent: textLines.join('\n'),
  };
}

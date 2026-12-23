import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createAdminClient } from '../_shared/supabaseAdmin.ts';
import { getAuthenticatedUser } from '../_shared/telegram.ts';

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const MAX_TEXT_LENGTH = 600;
const MAX_AUDIO_BASE64_LENGTH = 3_000_000; // ~2.2 MB binary audio
const GEMINI_TIMEOUT_MS = 25_000;

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/aac',
  'audio/mpeg',
  'audio/webm',
  'audio/ogg',
  'audio/wav',
]);

interface UserTypeRow {
  id: string;
  name: string;
  default_rrule: string | null;
  default_time: string | null;
}

interface LocalNowContext {
  todayIso: string;
  localTimeHHMM: string;
  weekdayEs: string;
}

function getLocalNowContext(timezone: string): LocalNowContext {
  const now = new Date();
  const tz = timezone || 'America/Costa_Rica';

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';

  const weekdayEs = new Intl.DateTimeFormat('es-CR', {
    timeZone: tz,
    weekday: 'long',
  }).format(now);

  return {
    todayIso: `${year}-${month}-${day}`,
    localTimeHHMM: `${hour}:${minute}`,
    weekdayEs,
  };
}

function normalizeAudioMimeType(raw: unknown): string | null {
  if (typeof raw !== 'string') {
    return 'audio/mp4';
  }
  const base = raw.split(';')[0].trim().toLowerCase();
  if (!ALLOWED_AUDIO_MIME_TYPES.has(base)) {
    return null;
  }
  if (base === 'audio/m4a' || base === 'audio/x-m4a') {
    return 'audio/mp4';
  }
  return base;
}

function buildSystemInstruction(params: {
  timezone: string;
  defaultAlertTime: string;
  localNow: LocalNowContext;
  activeTypes: readonly UserTypeRow[];
  isAudio: boolean;
}): string {
  const typesBlock =
    params.activeTypes.length > 0
      ? params.activeTypes
          .map(
            (t) =>
              `- id: "${t.id}", nombre: "${t.name}"${t.default_rrule ? `, repetición habitual: ${t.default_rrule}` : ''}${t.default_time ? `, hora habitual: ${t.default_time.slice(0, 5)}` : ''}`,
          )
          .join('\n')
      : '(El usuario no tiene Tipos activos)';

  return [
    'Eres el asistente de captura rápida de OnTrack (módulo de tareas, eventos y recordatorios de Essenshell).',
    'Tu tarea es interpretar UNA sola intención del usuario (en español) y devolver un único objeto JSON estructurado.',
    '',
    'CONTEXTO TEMPORAL ACTUAL DEL USUARIO:',
    `- Zona horaria: ${params.timezone}`,
    `- Fecha local actual: ${params.localNow.todayIso} (${params.localNow.weekdayEs})`,
    `- Hora local actual: ${params.localNow.localTimeHHMM}`,
    `- Hora estándar de avisos del usuario: ${params.defaultAlertTime}`,
    '',
    'TIPOS ACTIVOS DEL USUARIO (usa SOLO estos IDs exactos si encajan claramente; si hay duda, devuelve null):',
    typesBlock,
    '- Regla de desambiguación de Tipos en español: si existe un Tipo académico (ej. "Universidad", "Estudio", "U"), palabras como "tarea" (entregar/hacer una tarea), "examen", "parcial", "quiz", "proyecto", "clase" o "laboratorio" corresponden a ese Tipo académico, NO a "Trabajo". Usa "Trabajo" solo para asuntos laborales claros (jefe, cliente, oficina, reunión laboral, turno).',
    '- Nunca fuerces un Tipo si no hay una relación clara con su nombre; ante la duda, devuelve null.',
    '',
    'REGLAS DE CLASIFICACIÓN (kind):',
    '- "task": acción o pendiente que el usuario debe completar (ej. pagar, comprar, hacer pedido, enviar, llamar, estudiar, limpiar, recoger).',
    '- "event": cita, compromiso informativo, examen, partido, cumpleaños, vuelo, reunión o traslado con fecha (ej. examen el jueves, dentista a las 3, cumpleaños de Ana).',
    '',
    'REGLAS DE CURACIÓN EDITORIAL DEL TÍTULO (MUY IMPORTANTE):',
    '- NUNCA copies la frase literal del dictado ni incluyas muletillas ("necesito que me registres", "recuérdame", "tengo que", "anótame", "ponme").',
    '- Saca fechas, horas, repeticiones y avisos del título hacia sus campos reales (due_date, due_time, rrule, alerts).',
    '- Redacta un título corto, limpio, profesional y con capitalización natural (ej. "necesito que me registres hacer el pedido de la coca mañana a las 8" -> title: "Pedido Coca-Cola").',
    '- Corrige errores evidentes de ortografía o dictado por voz.',
    '- Si el usuario da detalles extra (cantidades, dirección, enlace, instrucciones), ponlos en "notes" en vez de inflar el título.',
    '',
    'REGLAS DE CAMPOS:',
    '- due_date: formato YYYY-MM-DD según la fecha local actual. Si es "event" o tiene "rrule", SIEMPRE debe tener fecha (usa la fecha actual si no se mencionó). Si es una "task" sin fecha ni repetición, devuelve null.',
    '- due_time: formato 24h HH:mm (ej. "08:00", "15:30") solo si se mencionó una hora específica; de lo contrario null.',
    '- rrule: regla RFC 5545 sin prefijo "RRULE:" solo si el usuario pide repetición (ej. "FREQ=DAILY", "FREQ=WEEKLY;BYDAY=MO,WE", "FREQ=MONTHLY", "FREQ=YEARLY"). Si no hay repetición, null.',
    '- alerts: lista de avisos relativos SOLO si el usuario pidió recordatorios explícitos (ej. "avísame 30 min antes" -> [{ unit: "minutes", value: 30, at_time: null }]; "un día antes a las 2 pm" -> [{ unit: "days", value: 1, at_time: "14:00" }]).',
    '  REGLA CRÍTICA DE AVISOS: nunca generes avisos en "minutes" ni "hours" si due_time es null. Si el usuario no pidió avisos explícitos, devuelve [].',
    '- notes: detalles adicionales limpios o null.',
    params.isAudio
      ? [
          '- transcript: transcripción literal breve en español de lo que escuchaste en el audio.',
          '- REGLA ANTI-ALUCINACIÓN EN AUDIO: si el audio es silencio, ruido de fondo, estática o no se entiende una frase clara en español, NO inventes ni adivines ninguna tarea ni evento: devuelve title: null y transcript: null.',
        ].join('\n')
      : '- transcript: null.',
  ].join('\n');
}

const GEMINI_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    kind: {
      type: 'STRING',
      enum: ['task', 'event'],
      description:
        'Clasificación automática: task para acción/pendiente, event para cita o fecha informativa.',
    },
    title: {
      type: 'STRING',
      nullable: true,
      description:
        'Título corto, limpio y normalizado sin muletillas, fechas ni horas; null si el audio es silencio o no se entiende.',
    },
    due_date: {
      type: 'STRING',
      nullable: true,
      description: 'Fecha en formato YYYY-MM-DD o null para tareas sin fecha.',
    },
    due_time: {
      type: 'STRING',
      nullable: true,
      description: 'Hora fija en formato 24h HH:mm o null.',
    },
    type_id: {
      type: 'STRING',
      nullable: true,
      description: 'ID exacto de uno de los Tipos activos del usuario, o null si ninguno aplica.',
    },
    rrule: {
      type: 'STRING',
      nullable: true,
      description: 'Regla RFC 5545 sin prefijo RRULE: (ej. FREQ=WEEKLY;BYDAY=TU,TH) o null.',
    },
    alerts: {
      type: 'ARRAY',
      description:
        'Avisos relativos solicitados explícitamente por el usuario; [] si no pidió ninguno.',
      items: {
        type: 'OBJECT',
        properties: {
          unit: {
            type: 'STRING',
            enum: ['minutes', 'hours', 'days'],
          },
          value: {
            type: 'INTEGER',
          },
          at_time: {
            type: 'STRING',
            nullable: true,
          },
        },
        required: ['unit', 'value'],
      },
    },
    notes: {
      type: 'STRING',
      nullable: true,
      description: 'Detalles extra que no deben inflar el título, o null.',
    },
    transcript: {
      type: 'STRING',
      nullable: true,
      description: 'Transcripción limpia cuando la entrada es audio, o null si fue texto.',
    },
  },
  required: ['kind', 'alerts'],
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  try {
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY')?.trim();
    if (!geminiApiKey) {
      return jsonResponse(
        { error: 'La captura rápida con IA no está configurada todavía en el servidor.' },
        503,
      );
    }

    const admin = createAdminClient();
    const { user, error: authError } = await getAuthenticatedUser(req, admin);
    if (authError || !user) {
      return jsonResponse({ error: authError ?? 'No autorizado.' }, 401);
    }

    const payload = await req.json().catch(() => null);
    if (!payload || typeof payload !== 'object') {
      return jsonResponse({ error: 'Solicitud inválida.' }, 400);
    }

    const rawText = typeof payload.text === 'string' ? payload.text.trim() : '';
    const rawAudioBase64 =
      typeof payload.audioBase64 === 'string' ? payload.audioBase64.trim() : '';

    if (!rawText && !rawAudioBase64) {
      return jsonResponse({ error: 'Escribe una frase o graba un audio para interpretar.' }, 400);
    }

    if (rawText.length > MAX_TEXT_LENGTH) {
      return jsonResponse(
        { error: `El texto es demasiado largo (máximo ${MAX_TEXT_LENGTH} caracteres).` },
        400,
      );
    }

    const isAudio = rawAudioBase64.length > 0;
    let audioMimeType = 'audio/mp4';
    if (isAudio) {
      if (rawAudioBase64.length > MAX_AUDIO_BASE64_LENGTH) {
        return jsonResponse(
          { error: 'El audio es demasiado largo. Intenta con una nota más breve.' },
          400,
        );
      }
      const normalizedMime = normalizeAudioMimeType(payload.mimeType);
      if (!normalizedMime) {
        return jsonResponse({ error: 'Formato de audio no compatible.' }, 400);
      }
      audioMimeType = normalizedMime;
    }

    const [{ data: profile }, { data: typesData }] = await Promise.all([
      admin.from('profiles').select('timezone, default_alert_time').eq('id', user.id).maybeSingle(),
      admin
        .from('ontrack_types')
        .select('id, name, default_rrule, default_time')
        .eq('user_id', user.id)
        .is('archived_at', null)
        .order('name', { ascending: true }),
    ]);

    const timezone = profile?.timezone || 'America/Costa_Rica';
    const defaultAlertTime = (profile?.default_alert_time || '07:00:00').slice(0, 5);
    const activeTypes = (typesData ?? []) as UserTypeRow[];
    const localNow = getLocalNowContext(timezone);

    const systemInstruction = buildSystemInstruction({
      timezone,
      defaultAlertTime,
      localNow,
      activeTypes,
      isAudio,
    });

    const userParts: Record<string, unknown>[] = [];
    if (isAudio) {
      userParts.push({
        inline_data: {
          mime_type: audioMimeType,
          data: rawAudioBase64,
        },
      });
      userParts.push({
        text: rawText
          ? `Escucha el audio y considera también esta aclaración en texto: "${rawText}". Devuelve el JSON estructurado.`
          : 'Escucha este audio en español, transcribe brevemente lo dicho y extrae la tarea o evento de OnTrack en JSON estructurado.',
      });
    } else {
      userParts.push({
        text: rawText,
      });
    }

    const model = Deno.env.get('GEMINI_MODEL')?.trim() || DEFAULT_GEMINI_MODEL;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

    let geminiRes: Response;
    try {
      geminiRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': geminiApiKey,
        },
        body: JSON.stringify({
          system_instruction: {
            parts: [{ text: systemInstruction }],
          },
          contents: [
            {
              role: 'user',
              parts: userParts,
            },
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json',
            responseSchema: GEMINI_RESPONSE_SCHEMA,
          },
        }),
        signal: controller.signal,
      });
    } catch (err) {
      clearTimeout(timeoutId);
      const isAbort = err instanceof Error && err.name === 'AbortError';
      return jsonResponse(
        {
          error: isAbort
            ? 'La interpretación tardó demasiado. Intenta de nuevo o usa el formulario manual.'
            : 'No pudimos conectar con el servicio de IA. Usa el formulario manual o intenta más tarde.',
        },
        isAbort ? 504 : 502,
      );
    } finally {
      clearTimeout(timeoutId);
    }

    if (geminiRes.status === 429) {
      return jsonResponse(
        {
          error:
            'Se alcanzó el límite temporal de consultas de IA. Intenta en unos minutos o usa el formulario manual.',
        },
        429,
      );
    }

    if (!geminiRes.ok) {
      const errDetail = await geminiRes.text().catch(() => '');
      console.error('Gemini API error', geminiRes.status, errDetail.slice(0, 400));
      return jsonResponse(
        { error: 'No pudimos interpretar tu solicitud en este momento. Intenta de nuevo.' },
        502,
      );
    }

    const geminiJson = await geminiRes.json().catch(() => null);
    const candidateText =
      geminiJson?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: unknown }) => (typeof p?.text === 'string' ? p.text : ''))
        .join('')
        .trim() ?? '';

    if (!candidateText) {
      return jsonResponse(
        { error: 'No se pudo entender el contenido. Intenta decirlo o escribirlo de otra forma.' },
        422,
      );
    }

    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = JSON.parse(candidateText) as Record<string, unknown>;
    } catch {
      return jsonResponse({ error: 'La respuesta de IA llegó incompleta. Intenta de nuevo.' }, 502);
    }

    if (!parsed || typeof parsed.title !== 'string' || !parsed.title.trim()) {
      return jsonResponse(
        {
          error: isAudio
            ? 'No escuchamos una voz clara en el audio. Revisa qué micrófono está seleccionado e intenta de nuevo.'
            : 'No detectamos una tarea o evento claro. Prueba con una frase más concreta.',
        },
        422,
      );
    }

    // Defensive server-side whitelist of type_id so foreign IDs never leak to the client.
    const validTypeIds = new Set(activeTypes.map((t) => t.id));
    if (typeof parsed.type_id === 'string' && !validTypeIds.has(parsed.type_id)) {
      parsed.type_id = null;
    }

    return jsonResponse(
      {
        ok: true,
        todayIso: localNow.todayIso,
        draft: parsed,
      },
      200,
    );
  } catch {
    return jsonResponse({ error: 'Error inesperado al interpretar la captura rápida.' }, 500);
  }
});

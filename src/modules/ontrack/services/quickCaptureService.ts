import { isSupabaseConfigured, supabase } from '@/core/supabase';
import { type OnTrackType } from '@/modules/ontrack/types';
import {
  type OnTrackQuickCaptureDraft,
  type RawQuickCaptureResponse,
  sanitizeQuickCaptureDraft,
} from '@/modules/ontrack/utils/quickCaptureUtils';

export interface InterpretQuickCaptureInput {
  text?: string;
  audioBase64?: string;
  mimeType?: string;
  activeTypes: readonly OnTrackType[];
  todayIso: string;
}

interface EdgeCapturePayload {
  ok?: boolean;
  todayIso?: string;
  draft?: RawQuickCaptureResponse;
  error?: string;
}

/**
 * Sends a natural-language phrase or recorded voice clip to the `ontrack-quick-capture`
 * Edge Function and sanitizes the structured draft against OnTrack invariants.
 */
export async function interpretOnTrackQuickCapture(
  input: InterpretQuickCaptureInput,
): Promise<OnTrackQuickCaptureDraft> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase no está configurado en este entorno.');
  }

  const body: Record<string, string> = {};
  if (input.text && input.text.trim()) {
    body.text = input.text.trim();
  }
  if (input.audioBase64 && input.audioBase64.trim()) {
    body.audioBase64 = input.audioBase64.trim();
    if (input.mimeType) {
      body.mimeType = input.mimeType;
    }
  }

  const { data, error } = await supabase.functions.invoke<EdgeCapturePayload>(
    'ontrack-quick-capture',
    { body },
  );

  if (error) {
    // Extract server-provided Spanish error message from FunctionsHttpError when available.
    const context = (error as { context?: Response }).context;
    if (context && typeof context.json === 'function') {
      const errBody = (await context.json().catch(() => null)) as { error?: string } | null;
      if (errBody?.error) {
        throw new Error(errBody.error);
      }
    }
    throw new Error(
      'No pudimos conectar con el asistente de captura rápida. Puedes usar el formulario manual.',
    );
  }

  if (!data?.ok || !data.draft) {
    throw new Error(
      data?.error ??
        'No pudimos interpretar tu solicitud. Prueba con otra frase o usa el formulario.',
    );
  }

  const sanitized = sanitizeQuickCaptureDraft(data.draft, {
    activeTypes: input.activeTypes,
    todayIso: data.todayIso || input.todayIso,
  });

  if (!sanitized) {
    throw new Error(
      'No detectamos un título claro para la tarea o evento. Intenta describirlo de nuevo.',
    );
  }

  return sanitized;
}

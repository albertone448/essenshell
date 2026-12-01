import {
  isSupabaseConfigured,
  supabase,
  supabasePublishableKey,
  supabaseUrl,
} from '@/core/supabase';

export interface TelegramLinkCodeResult {
  code: string;
  expiresAt: string;
  linkUrl: string;
}

async function callAuthenticatedEdgeFunction<TResponse>(
  functionName: string,
): Promise<{ data: TResponse | null; error: string | null }> {
  if (!isSupabaseConfigured) {
    return { data: null, error: 'Supabase no está configurado en este entorno.' };
  }

  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) {
    return { data: null, error: 'Tu sesión venció. Vuelve a iniciar sesión.' };
  }

  const response = await fetch(`${supabaseUrl}/functions/v1/${functionName}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: supabasePublishableKey,
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({}),
  });

  const json = (await response.json().catch(() => null)) as (TResponse & { error?: string }) | null;
  if (!response.ok) {
    return {
      data: null,
      error: json?.error ?? 'No pudimos completar la acción en Telegram.',
    };
  }

  return { data: json, error: null };
}

/** Requests a one-time Telegram link URL (t.me/essenshell_bot?start=<code>) from the server. */
export async function createTelegramLinkCode(): Promise<{
  data: TelegramLinkCodeResult | null;
  error: string | null;
}> {
  return callAuthenticatedEdgeFunction<TelegramLinkCodeResult>('telegram-link-code');
}

/** Triggers a test message to the user's linked Telegram chat via the server. */
export async function sendTelegramTestMessage(): Promise<{ error: string | null }> {
  const { error } = await callAuthenticatedEdgeFunction<{ ok: boolean }>('telegram-send-test');
  return { error };
}

/** Unlinks the user's Telegram chat on the server. */
export async function unlinkTelegramAccount(): Promise<{ error: string | null }> {
  const { error } = await callAuthenticatedEdgeFunction<{ ok: boolean }>('telegram-unlink');
  return { error };
}

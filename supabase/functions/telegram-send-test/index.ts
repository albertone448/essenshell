import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createAdminClient } from '../_shared/supabaseAdmin.ts';
import { getAuthenticatedUser, sendTelegramMessage } from '../_shared/telegram.ts';

function formatCostaRicaDateTime(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('es-CR', {
      timeZone,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  try {
    const admin = createAdminClient();
    const { user, error: authError } = await getAuthenticatedUser(req, admin);
    if (authError || !user) {
      return jsonResponse({ error: authError ?? 'No autorizado.' }, 401);
    }

    const { data: profile, error: profileError } = await admin
      .from('profiles')
      .select('telegram_chat_id, timezone')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError || !profile?.telegram_chat_id) {
      return jsonResponse({ error: 'Primero vincula tu chat de Telegram.' }, 400);
    }

    const formattedNow = formatCostaRicaDateTime(
      new Date(),
      profile.timezone || 'America/Costa_Rica',
    );
    const message =
      `<b>Mensaje de prueba · Essenshell</b>\n` +
      `Tu chat está conectado correctamente. Aquí recibirás tus avisos.\n` +
      `${formattedNow}`;

    const sendResult = await sendTelegramMessage(Number(profile.telegram_chat_id), message);
    if (!sendResult.ok) {
      return jsonResponse(
        {
          error: 'No pudimos enviar el mensaje a Telegram. Verifica que no hayas bloqueado el bot.',
        },
        502,
      );
    }

    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse({ error: 'No pudimos enviar el mensaje de prueba.' }, 500);
  }
});

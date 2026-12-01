import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createAdminClient } from '../_shared/supabaseAdmin.ts';
import { getAuthenticatedUser } from '../_shared/telegram.ts';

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

    const { error: updateError } = await admin
      .from('profiles')
      .update({
        telegram_chat_id: null,
        telegram_linked_at: null,
      })
      .eq('id', user.id);

    if (updateError) {
      return jsonResponse({ error: 'No pudimos desvincular tu cuenta de Telegram.' }, 500);
    }

    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse({ error: 'No pudimos desvincular tu cuenta de Telegram.' }, 500);
  }
});

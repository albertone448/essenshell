import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createAdminClient } from '../_shared/supabaseAdmin.ts';
import { getAuthenticatedUser, TELEGRAM_BOT_USERNAME } from '../_shared/telegram.ts';

const CODE_TTL_MINUTES = 10;

function generateLinkCode(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  // Base64url produces 32 characters strictly within [A-Za-z0-9_-], compatible with Telegram /start.
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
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

    const code = generateLinkCode();
    const expiresAt = new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000).toISOString();

    const { error: insertError } = await admin.from('telegram_link_codes').insert({
      code,
      user_id: user.id,
      expires_at: expiresAt,
    });

    if (insertError) {
      return jsonResponse({ error: 'No pudimos generar el enlace de vinculación.' }, 500);
    }

    return jsonResponse({
      code,
      expiresAt,
      linkUrl: `https://t.me/${TELEGRAM_BOT_USERNAME}?start=${code}`,
    });
  } catch {
    return jsonResponse({ error: 'No pudimos generar el enlace de vinculación.' }, 500);
  }
});

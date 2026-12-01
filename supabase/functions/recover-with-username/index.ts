import {
  getClientIp,
  isWithinRateLimit,
  maskEmail,
  normalizeUsername,
  resolveEmailByUsername,
  USERNAME_REGEX,
} from '../_shared/authHelpers.ts';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createAdminClient, createAuthClient } from '../_shared/supabaseAdmin.ts';

const WINDOW_SECONDS = 15 * 60;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  try {
    const payload = await req.json().catch(() => null);
    const action = payload?.action === 'verify' ? 'verify' : 'request';
    const username = normalizeUsername(payload?.username);

    if (!USERNAME_REGEX.test(username)) {
      return jsonResponse({ error: 'Ingresa un nombre de usuario válido.' }, 400);
    }

    const admin = createAdminClient();
    const ip = getClientIp(req);

    if (action === 'request') {
      const allowed = await isWithinRateLimit(
        admin,
        'recover-request',
        username,
        ip,
        5,
        15,
        WINDOW_SECONDS,
      );

      if (!allowed) {
        return jsonResponse(
          { error: 'Demasiados intentos. Espera unos minutos antes de pedir otro código.' },
          429,
        );
      }

      const email = await resolveEmailByUsername(admin, username);
      if (!email) {
        // Do not reveal whether the username exists.
        return jsonResponse({ ok: true, maskedEmail: null });
      }

      const authClient = createAuthClient();
      const { error } = await authClient.auth.resetPasswordForEmail(email);
      if (error) {
        return jsonResponse(
          { error: 'No pudimos enviar el código en este momento. Intenta de nuevo.' },
          500,
        );
      }

      return jsonResponse({
        ok: true,
        maskedEmail: maskEmail(email),
      });
    }

    // action === 'verify'
    const token = typeof payload?.token === 'string' ? payload.token.trim() : '';
    if (!/^\d{6,8}$/.test(token)) {
      return jsonResponse({ error: 'El código no es válido o ya venció.' }, 400);
    }

    const allowed = await isWithinRateLimit(
      admin,
      'recover-verify',
      username,
      ip,
      10,
      20,
      WINDOW_SECONDS,
    );

    if (!allowed) {
      return jsonResponse(
        { error: 'Demasiados intentos. Espera unos minutos e intenta de nuevo.' },
        429,
      );
    }

    const email = await resolveEmailByUsername(admin, username);
    if (!email) {
      return jsonResponse({ error: 'El código no es válido o ya venció.' }, 400);
    }

    const authClient = createAuthClient();
    const { data, error } = await authClient.auth.verifyOtp({
      email,
      token,
      type: 'recovery',
    });

    if (error || !data.session) {
      return jsonResponse({ error: 'El código no es válido o ya venció.' }, 400);
    }

    return jsonResponse({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_in: data.session.expires_in,
      expires_at: data.session.expires_at,
      token_type: data.session.token_type,
    });
  } catch {
    return jsonResponse({ error: 'Ocurrió un error al procesar la recuperación.' }, 500);
  }
});

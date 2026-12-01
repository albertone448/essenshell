import {
  getClientIp,
  isWithinRateLimit,
  normalizeUsername,
  resolveEmailByUsername,
  USERNAME_REGEX,
} from '../_shared/authHelpers.ts';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createAdminClient, createAuthClient } from '../_shared/supabaseAdmin.ts';

const WINDOW_SECONDS = 15 * 60;
const MAX_ATTEMPTS_PER_USER = 10;
const MAX_ATTEMPTS_PER_IP = 25;
const INVALID_CREDENTIALS_MESSAGE = 'Usuario o contraseña incorrectos.';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  try {
    const payload = await req.json().catch(() => null);
    const username = normalizeUsername(payload?.username);
    const password = typeof payload?.password === 'string' ? payload.password : '';

    if (!USERNAME_REGEX.test(username) || password.length === 0) {
      return jsonResponse({ error: INVALID_CREDENTIALS_MESSAGE }, 401);
    }

    const admin = createAdminClient();
    const ip = getClientIp(req);

    const allowed = await isWithinRateLimit(
      admin,
      'login',
      username,
      ip,
      MAX_ATTEMPTS_PER_USER,
      MAX_ATTEMPTS_PER_IP,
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
      return jsonResponse({ error: INVALID_CREDENTIALS_MESSAGE }, 401);
    }

    const authClient = createAuthClient();
    const { data, error } = await authClient.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.session) {
      return jsonResponse({ error: INVALID_CREDENTIALS_MESSAGE }, 401);
    }

    // Return only the session tokens; never expose the user's email address.
    return jsonResponse({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_in: data.session.expires_in,
      expires_at: data.session.expires_at,
      token_type: data.session.token_type,
    });
  } catch {
    return jsonResponse({ error: 'No pudimos iniciar sesión. Intenta de nuevo.' }, 500);
  }
});

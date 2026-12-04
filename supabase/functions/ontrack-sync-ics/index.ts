import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { type SubscriptionRow, syncSubscriptionInDb } from '../_shared/icsSync.ts';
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

    const payload = await req.json().catch(() => null);
    const subscriptionId =
      typeof payload?.subscriptionId === 'string' ? payload.subscriptionId.trim() : '';

    if (!subscriptionId) {
      return jsonResponse({ error: 'Falta el identificador de la suscripción.' }, 400);
    }

    const [{ data: subscription, error: subErr }, { data: profile }] = await Promise.all([
      admin
        .from('ontrack_calendar_subscriptions')
        .select('id, user_id, name, feed_url, type_id, default_alerts, enabled')
        .eq('id', subscriptionId)
        .eq('user_id', user.id)
        .maybeSingle(),
      admin.from('profiles').select('timezone, default_alert_time').eq('id', user.id).maybeSingle(),
    ]);

    if (subErr || !subscription) {
      return jsonResponse({ error: 'No encontramos esa suscripción de calendario.' }, 404);
    }

    const timezone = profile?.timezone || 'America/Costa_Rica';
    const defaultAlertTime = (profile?.default_alert_time || '07:00:00').slice(0, 5);

    const result = await syncSubscriptionInDb({
      admin,
      subscription: subscription as SubscriptionRow,
      timezone,
      defaultAlertTime,
    });

    if (!result.ok) {
      return jsonResponse(
        {
          ok: false,
          error: result.error ?? 'No pudimos sincronizar el calendario.',
          created: 0,
          updated: 0,
          deleted: 0,
          totalUpcoming: 0,
        },
        422,
      );
    }

    return jsonResponse(result, 200);
  } catch {
    return jsonResponse(
      { ok: false, error: 'Error inesperado al sincronizar el calendario.' },
      500,
    );
  }
});

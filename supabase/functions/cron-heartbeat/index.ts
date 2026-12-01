import { jsonResponse } from '../_shared/cors.ts';
import { createAdminClient } from '../_shared/supabaseAdmin.ts';
import { safeEqual } from '../_shared/telegram.ts';

Deno.serve(async (req) => {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  const expectedSecret = Deno.env.get('CRON_SECRET');
  const receivedSecret = req.headers.get('x-cron-secret') ?? '';

  if (!expectedSecret || !safeEqual(receivedSecret, expectedSecret)) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  try {
    const admin = createAdminClient();
    const { count, error } = await admin
      .from('profiles')
      .select('id', { count: 'exact', head: true });

    if (error) {
      return jsonResponse({ ok: false, error: 'Database heartbeat failed.' }, 500);
    }

    return jsonResponse({
      ok: true,
      timestamp: new Date().toISOString(),
      profilesCount: count ?? 0,
    });
  } catch {
    return jsonResponse({ ok: false, error: 'Unexpected heartbeat error.' }, 500);
  }
});

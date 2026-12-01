import { jsonResponse } from '../_shared/cors.ts';
import { createAdminClient } from '../_shared/supabaseAdmin.ts';
import { safeEqual, sendTelegramMessage } from '../_shared/telegram.ts';

interface TelegramUpdate {
  message?: {
    chat?: {
      id?: number;
      type?: string;
    };
    text?: string;
  };
}

const GENERIC_HELP_REPLY =
  'Este chat es solo para tus avisos de Essenshell. Si necesitas vincular tu cuenta, hazlo desde Ajustes > Telegram.';

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  const expectedSecret = Deno.env.get('TELEGRAM_WEBHOOK_SECRET');
  const receivedSecret = req.headers.get('x-telegram-bot-api-secret-token') ?? '';

  if (!expectedSecret || !safeEqual(receivedSecret, expectedSecret)) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  try {
    const update = (await req.json().catch(() => null)) as TelegramUpdate | null;
    const chatId = update?.message?.chat?.id;
    const chatType = update?.message?.chat?.type;
    const text = (update?.message?.text ?? '').trim();

    if (!chatId || chatType !== 'private' || text.length === 0) {
      return jsonResponse({ ok: true });
    }

    const startMatch = /^\/start(?:\s+(\S+))?$/.exec(text);
    if (!startMatch) {
      await sendTelegramMessage(chatId, GENERIC_HELP_REPLY);
      return jsonResponse({ ok: true });
    }

    const code = startMatch[1];
    if (!code) {
      await sendTelegramMessage(
        chatId,
        'Para vincular tu cuenta, abre Essenshell y ve a Ajustes > Telegram.',
      );
      return jsonResponse({ ok: true });
    }

    const admin = createAdminClient();
    const { data: linkRow, error: lookupError } = await admin
      .from('telegram_link_codes')
      .select('code, user_id, expires_at, used_at')
      .eq('code', code)
      .maybeSingle();

    if (lookupError || !linkRow) {
      await sendTelegramMessage(
        chatId,
        'No pude vincular tu cuenta. El código no es válido. Genera uno nuevo en Ajustes > Telegram.',
      );
      return jsonResponse({ ok: true });
    }

    if (linkRow.used_at) {
      await sendTelegramMessage(
        chatId,
        'No pude vincular tu cuenta. Ese código ya se usó. Genera uno nuevo en Ajustes > Telegram.',
      );
      return jsonResponse({ ok: true });
    }

    if (new Date(linkRow.expires_at).getTime() <= Date.now()) {
      await sendTelegramMessage(
        chatId,
        'No pude vincular tu cuenta. El código ya venció. Genera uno nuevo en Ajustes > Telegram.',
      );
      return jsonResponse({ ok: true });
    }

    // Prevent another user from silently hijacking an already linked chat_id.
    const { data: existingOwner } = await admin
      .from('profiles')
      .select('id')
      .eq('telegram_chat_id', chatId)
      .maybeSingle();

    if (existingOwner && existingOwner.id !== linkRow.user_id) {
      await sendTelegramMessage(
        chatId,
        'Este chat de Telegram ya está vinculado a otra cuenta de Essenshell. Desvincúlalo primero desde Ajustes.',
      );
      return jsonResponse({ ok: true });
    }

    const nowIso = new Date().toISOString();

    // Mark code as used atomically (only if still unused) before linking the profile.
    const { data: consumed, error: consumeError } = await admin
      .from('telegram_link_codes')
      .update({ used_at: nowIso })
      .eq('code', code)
      .is('used_at', null)
      .select('code')
      .maybeSingle();

    if (consumeError || !consumed) {
      await sendTelegramMessage(
        chatId,
        'No pude vincular tu cuenta. Ese código ya se usó. Genera uno nuevo en Ajustes > Telegram.',
      );
      return jsonResponse({ ok: true });
    }

    const { error: profileError } = await admin
      .from('profiles')
      .update({
        telegram_chat_id: chatId,
        telegram_linked_at: nowIso,
      })
      .eq('id', linkRow.user_id);

    if (profileError) {
      await sendTelegramMessage(
        chatId,
        'Ocurrió un error al guardar la vinculación. Intenta generar un nuevo código en Ajustes > Telegram.',
      );
      return jsonResponse({ ok: true });
    }

    await sendTelegramMessage(
      chatId,
      '<b>Listo.</b> Tu chat de Telegram quedó vinculado a Essenshell. Aquí recibirás tus avisos.',
    );

    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse({ ok: true });
  }
});

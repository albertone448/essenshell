import { jsonResponse } from '../_shared/cors.ts';
import { formatOnTrackTelegramNotification } from '../_shared/ontrackTelegramFormat.ts';
import { createAdminClient } from '../_shared/supabaseAdmin.ts';
import {
  answerCallbackQuery,
  editTelegramMessage,
  safeEqual,
  sendTelegramMessage,
} from '../_shared/telegram.ts';

function getTodayInTimezone(timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone || 'America/Costa_Rica',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

interface TelegramUpdate {
  message?: {
    chat?: {
      id?: number;
      type?: string;
    };
    text?: string;
  };
  callback_query?: {
    id: string;
    from?: { id?: number };
    data?: string;
    message?: {
      message_id?: number;
      chat?: { id?: number };
      text?: string;
    };
  };
}

const GENERIC_HELP_REPLY =
  'Este chat es solo para tus avisos de Essenshell. Si necesitas vincular tu cuenta, hazlo desde Ajustes > Telegram.';

async function handleOnTrackTaskCallback(
  cq: NonNullable<TelegramUpdate['callback_query']>,
  action: 'done' | 'omit',
  itemId: string,
): Promise<void> {
  const chatId = cq.message?.chat?.id ?? cq.from?.id;
  const messageId = cq.message?.message_id;

  if (!chatId) {
    await answerCallbackQuery(cq.id, 'No pudimos identificar tu chat.');
    return;
  }

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from('profiles')
    .select('id, timezone')
    .eq('telegram_chat_id', chatId)
    .maybeSingle();

  if (!profile) {
    await answerCallbackQuery(cq.id, 'Tu cuenta de Telegram no está vinculada.');
    return;
  }

  const { data: item } = await admin
    .from('ontrack_items')
    .select('id, kind, status, title, due_date, due_time, type_id, subscription_id, notes')
    .eq('id', itemId)
    .eq('user_id', profile.id)
    .maybeSingle();

  if (!item || item.kind !== 'task') {
    await answerCallbackQuery(cq.id, 'Esta tarea ya no está disponible.');
    return;
  }

  let typeName: string | null = null;
  if (item.type_id) {
    const { data: typeRow } = await admin
      .from('ontrack_types')
      .select('name')
      .eq('id', item.type_id)
      .maybeSingle();
    typeName = typeRow?.name ?? null;
  }

  let subscriptionName: string | null = null;
  if (item.subscription_id) {
    const { data: subRow } = await admin
      .from('ontrack_calendar_subscriptions')
      .select('name')
      .eq('id', item.subscription_id)
      .maybeSingle();
    subscriptionName = subRow?.name ?? null;
  }

  const todayIso = getTodayInTimezone(profile.timezone || 'America/Costa_Rica');
  const formatted = formatOnTrackTelegramNotification({
    kind: 'task',
    title: item.title,
    dueDate: item.due_date ?? null,
    dueTime: item.due_time ?? null,
    todayIso,
    typeName,
    subscriptionName,
    notes: item.notes ?? null,
  });

  if (item.status === 'completed') {
    await answerCallbackQuery(cq.id, 'Ya estaba marcada como hecha.');
    if (messageId) {
      await editTelegramMessage(
        chatId,
        messageId,
        `${formatted.html}\n\n✓ <i>Hecha</i>`,
        undefined,
        `${formatted.plainText}\n\n✓ Hecha`,
      );
    }
    return;
  }

  if (item.status === 'omitted') {
    await answerCallbackQuery(cq.id, 'Ya estaba marcada como omitida.');
    if (messageId) {
      await editTelegramMessage(
        chatId,
        messageId,
        `${formatted.html}\n\n— <i>Omitida</i>`,
        undefined,
        `${formatted.plainText}\n\n— Omitida`,
      );
    }
    return;
  }

  const nowIso = new Date().toISOString();
  const updatePayload =
    action === 'done'
      ? { status: 'completed', completed_at: nowIso, omitted_at: null }
      : { status: 'omitted', omitted_at: nowIso, completed_at: null };

  const { error: updateError } = await admin
    .from('ontrack_items')
    .update(updatePayload)
    .eq('id', item.id)
    .eq('user_id', profile.id);

  if (updateError) {
    await answerCallbackQuery(cq.id, 'No pudimos actualizar la tarea. Intenta de nuevo.');
    return;
  }

  // Cancel any remaining pending alerts for this occurrence (future series occurrences stay intact).
  await admin
    .from('ontrack_alerts')
    .update({ status: 'cancelled' })
    .eq('item_id', item.id)
    .eq('status', 'pending');

  if (action === 'done') {
    await answerCallbackQuery(cq.id, 'Marcada como hecha.');
    if (messageId) {
      await editTelegramMessage(
        chatId,
        messageId,
        `${formatted.html}\n\n✓ <i>Hecha</i>`,
        undefined,
        `${formatted.plainText}\n\n✓ Hecha`,
      );
    }
  } else {
    await answerCallbackQuery(cq.id, 'Marcada como omitida.');
    if (messageId) {
      await editTelegramMessage(
        chatId,
        messageId,
        `${formatted.html}\n\n— <i>Omitida</i>`,
        undefined,
        `${formatted.plainText}\n\n— Omitida`,
      );
    }
  }
}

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

    // 1. Handle inline button callbacks (OnTrack "Hecho" and "Omitir")
    if (update?.callback_query) {
      const data = update.callback_query.data ?? '';
      const actionMatch = /^ot:(done|omit):([0-9a-f-]{36})$/i.exec(data);
      if (actionMatch?.[1] && actionMatch[2]) {
        await handleOnTrackTaskCallback(
          update.callback_query,
          actionMatch[1].toLowerCase() as 'done' | 'omit',
          actionMatch[2],
        );
      } else {
        await answerCallbackQuery(update.callback_query.id);
      }
      return jsonResponse({ ok: true });
    }

    // 2. Handle private text messages (/start <code> linking or generic help)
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

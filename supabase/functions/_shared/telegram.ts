import { type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2';

export const TELEGRAM_BOT_USERNAME = 'essenshell_bot';

export interface TelegramInlineButton {
  text: string;
  callback_data: string;
}

export interface TelegramReplyMarkup {
  inline_keyboard: TelegramInlineButton[][];
}

function getBotToken(): string {
  const token = Deno.env.get('TELEGRAM_BOT_TOKEN');
  if (!token) {
    throw new Error('Missing TELEGRAM_BOT_TOKEN secret');
  }
  return token;
}

/** Constant-time string comparison to avoid timing leaks on webhook/cron secrets. */
export function safeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  if (aBytes.length !== bBytes.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < aBytes.length; i += 1) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff === 0;
}

/** Validates the Bearer JWT from the request against Supabase Auth. */
export async function getAuthenticatedUser(
  req: Request,
  admin: SupabaseClient,
): Promise<{ user: User | null; error: string | null }> {
  const authHeader = req.headers.get('Authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!match?.[1]) {
    return { user: null, error: 'No autorizado.' };
  }

  const { data, error } = await admin.auth.getUser(match[1]);
  if (error || !data.user) {
    return { user: null, error: 'Sesión inválida o vencida.' };
  }

  return { user: data.user, error: null };
}

/** Escapes special HTML characters for Telegram parse_mode=HTML (including quotes for href). */
export function escapeTelegramHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function stripTelegramHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replaceAll('&quot;', '"')
    .replaceAll('&gt;', '>')
    .replaceAll('&lt;', '<')
    .replaceAll('&amp;', '&');
}

/** Sends a plain/HTML message (with optional inline keyboard) through the Telegram Bot API. */
export async function sendTelegramMessage(
  chatId: number,
  text: string,
  replyMarkup?: TelegramReplyMarkup,
  plainFallback?: string,
): Promise<{ ok: boolean; messageId?: number; error?: string }> {
  const token = getBotToken();
  const payload: Record<string, unknown> = {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
  };
  if (replyMarkup) {
    payload.reply_markup = replyMarkup;
  }

  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    // Fallback to plain text if Telegram rejects HTML entities (HTTP 400)
    if (response.status === 400) {
      const fallbackPayload: Record<string, unknown> = {
        chat_id: chatId,
        text: plainFallback ?? stripTelegramHtml(text),
        disable_web_page_preview: true,
      };
      if (replyMarkup) {
        fallbackPayload.reply_markup = replyMarkup;
      }
      const fallbackRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fallbackPayload),
      });
      if (fallbackRes.ok) {
        const fbJson = (await fallbackRes.json().catch(() => null)) as {
          result?: { message_id?: number };
        } | null;
        return { ok: true, messageId: fbJson?.result?.message_id };
      }
    }
    return { ok: false, error: detail || `Telegram HTTP ${response.status}` };
  }

  const json = (await response.json().catch(() => null)) as {
    result?: { message_id?: number };
  } | null;

  return { ok: true, messageId: json?.result?.message_id };
}

/** Answers a Telegram callback_query so the client stops showing a loading spinner. */
export async function answerCallbackQuery(callbackQueryId: string, text?: string): Promise<void> {
  const token = getBotToken();
  await fetch(`https://api.telegram.org/bot${token}/answerCallbackQuery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      callback_query_id: callbackQueryId,
      text,
    }),
  });
}

/** Edits an existing Telegram message text and optionally clears/replaces its inline keyboard. */
export async function editTelegramMessage(
  chatId: number,
  messageId: number,
  text: string,
  replyMarkup?: TelegramReplyMarkup,
  plainFallback?: string,
): Promise<void> {
  const token = getBotToken();
  const response = await fetch(`https://api.telegram.org/bot${token}/editMessageText`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      message_id: messageId,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      reply_markup: replyMarkup ?? { inline_keyboard: [] },
    }),
  });

  if (!response.ok && response.status === 400) {
    await fetch(`https://api.telegram.org/bot${token}/editMessageText`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        message_id: messageId,
        text: plainFallback ?? stripTelegramHtml(text),
        disable_web_page_preview: true,
        reply_markup: replyMarkup ?? { inline_keyboard: [] },
      }),
    });
  }
}

export interface ModuleNotificationInput {
  admin: SupabaseClient;
  userId: string;
  moduleId: string;
  moduleTag: string;
  title: string;
  body: string;
  /** Optional pre-formatted HTML message (overrides default [moduleTag] title/body wrapper). */
  htmlMessage?: string;
  /** Optional plain-text fallback if Telegram rejects HTML entities. */
  plainFallback?: string;
  replyMarkup?: TelegramReplyMarkup;
}

/**
 * Core notification delivery service:
 * verifies global notifications enabled, module enabled, module not muted, and Telegram linked
 * before sending anything to Telegram.
 */
export async function sendModuleTelegramNotification(
  input: ModuleNotificationInput,
): Promise<{ sent: boolean; messageId?: number; reason?: string }> {
  const { data: moduleRow, error: moduleError } = await input.admin
    .from('user_modules')
    .select('enabled, notifications_muted')
    .eq('user_id', input.userId)
    .eq('module_id', input.moduleId)
    .maybeSingle();

  if (moduleError || !moduleRow?.enabled) {
    return { sent: false, reason: 'module_disabled' };
  }

  if (moduleRow.notifications_muted) {
    return { sent: false, reason: 'module_muted' };
  }

  const { data: profile, error: profileError } = await input.admin
    .from('profiles')
    .select('telegram_chat_id, notifications_enabled')
    .eq('id', input.userId)
    .maybeSingle();

  if (profileError || !profile?.telegram_chat_id) {
    return { sent: false, reason: 'telegram_not_linked' };
  }

  if (profile.notifications_enabled === false) {
    return { sent: false, reason: 'notifications_paused' };
  }

  const message =
    input.htmlMessage ??
    `<b>[${escapeTelegramHtml(input.moduleTag)}] ${escapeTelegramHtml(input.title)}</b>\n${input.body}`;
  const result = await sendTelegramMessage(
    Number(profile.telegram_chat_id),
    message,
    input.replyMarkup,
    input.plainFallback,
  );
  return result.ok
    ? { sent: true, messageId: result.messageId }
    : { sent: false, reason: result.error };
}

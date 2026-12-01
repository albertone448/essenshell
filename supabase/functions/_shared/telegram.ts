import { type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2';

export const TELEGRAM_BOT_USERNAME = 'essenshell_bot';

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

/** Sends a plain/HTML message through the Telegram Bot API. */
export async function sendTelegramMessage(
  chatId: number,
  text: string,
): Promise<{ ok: boolean; error?: string }> {
  const token = getBotToken();
  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    return { ok: false, error: detail || `Telegram HTTP ${response.status}` };
  }

  return { ok: true };
}

export interface ModuleNotificationInput {
  admin: SupabaseClient;
  userId: string;
  moduleId: string;
  moduleTag: string;
  title: string;
  body: string;
}

/**
 * Core notification delivery service: verifies that the originating module is enabled
 * for the user before sending anything to Telegram.
 */
export async function sendModuleTelegramNotification(
  input: ModuleNotificationInput,
): Promise<{ sent: boolean; reason?: string }> {
  const { data: moduleRow, error: moduleError } = await input.admin
    .from('user_modules')
    .select('enabled')
    .eq('user_id', input.userId)
    .eq('module_id', input.moduleId)
    .maybeSingle();

  if (moduleError || !moduleRow?.enabled) {
    return { sent: false, reason: 'module_disabled' };
  }

  const { data: profile, error: profileError } = await input.admin
    .from('profiles')
    .select('telegram_chat_id')
    .eq('id', input.userId)
    .maybeSingle();

  if (profileError || !profile?.telegram_chat_id) {
    return { sent: false, reason: 'telegram_not_linked' };
  }

  const message = `<b>${input.title} · ${input.moduleTag}</b>\n${input.body}`;
  const result = await sendTelegramMessage(Number(profile.telegram_chat_id), message);
  return result.ok ? { sent: true } : { sent: false, reason: result.error };
}

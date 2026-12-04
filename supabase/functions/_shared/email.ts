export interface SendBrevoEmailInput {
  toEmail: string;
  toName?: string | null;
  subject: string;
  htmlContent: string;
  textContent: string;
}

export interface SendEmailResult {
  ok: boolean;
  messageId?: string;
  error?: string;
}

const BREVO_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';

/**
 * Sends a transactional HTML + plain-text email through Brevo's HTTP API over HTTPS (port 443).
 * Fails gracefully when secrets are missing so callers like cron-heartbeat never crash.
 */
export async function sendBrevoEmail(input: SendBrevoEmailInput): Promise<SendEmailResult> {
  const apiKey = Deno.env.get('BREVO_API_KEY')?.trim();
  const senderEmail = Deno.env.get('BREVO_SENDER_EMAIL')?.trim();
  const senderName = Deno.env.get('BREVO_SENDER_NAME')?.trim() || 'Essenshell';

  if (!apiKey) {
    return { ok: false, error: 'Missing BREVO_API_KEY secret' };
  }
  if (!senderEmail) {
    return { ok: false, error: 'Missing BREVO_SENDER_EMAIL secret' };
  }

  try {
    const response = await fetch(BREVO_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [
          input.toName?.trim()
            ? { email: input.toEmail, name: input.toName.trim() }
            : { email: input.toEmail },
        ],
        subject: input.subject,
        htmlContent: input.htmlContent,
        textContent: input.textContent,
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      return { ok: false, error: detail || `Brevo HTTP ${response.status}` };
    }

    const json = (await response.json().catch(() => null)) as { messageId?: string } | null;
    return { ok: true, messageId: json?.messageId };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unexpected Brevo fetch error',
    };
  }
}

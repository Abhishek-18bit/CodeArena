import { env } from '../config/environment.js';

function parseSender(raw: string): { name?: string; email: string } {
  const match = raw.match(/^\s*([^<]+?)\s*<([^>]+)>\s*$/);
  if (match?.[1] && match[2]) {
    return { name: match[1].trim(), email: match[2].trim() };
  }
  return { email: raw.trim() };
}

function extractSafeErrorMessage(rawText: string): string {
  try {
    const parsed = JSON.parse(rawText) as { message?: string; code?: string };
    return [parsed.code, parsed.message].filter(Boolean).join(': ').slice(0, 180);
  } catch {
    return rawText.replace(/\s+/g, ' ').trim().slice(0, 180);
  }
}

export function hasDirectEmailProvider(): boolean {
  const emailFrom = env.EMAIL_FROM.trim();
  if (!emailFrom) return false;
  return Boolean(env.BREVO_API_KEY.trim() || env.RESEND_API_KEY.trim());
}

/**
 * Sends transactional email directly over HTTPS (port 443) so OTP delivery
 * does not stall when a free-tier background worker is asleep.
 * Returns true if a direct provider handled delivery, false if caller should
 * enqueue via BullMQ instead.
 */
export async function sendDirectTransactionalEmail(input: {
  to: string;
  subject: string;
  body: string;
}): Promise<boolean> {
  const emailFrom = env.EMAIL_FROM.trim();
  const brevoApiKey = env.BREVO_API_KEY.trim();
  const resendApiKey = env.RESEND_API_KEY.trim();

  if (brevoApiKey && emailFrom) {
    const sender = parseSender(emailFrom);
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': brevoApiKey,
      },
      body: JSON.stringify({
        sender,
        to: [{ email: input.to }],
        subject: input.subject,
        textContent: input.body,
      }),
    });
    if (!res.ok) {
      const detail = extractSafeErrorMessage(await res.text().catch(() => ''));
      throw new Error(`Brevo email delivery failed (${res.status})${detail ? `: ${detail}` : ''}`);
    }
    return true;
  }

  if (resendApiKey && emailFrom) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: emailFrom,
        to: [input.to],
        subject: input.subject,
        text: input.body,
      }),
    });
    if (!res.ok) {
      const detail = extractSafeErrorMessage(await res.text().catch(() => ''));
      throw new Error(`Resend email delivery failed (${res.status})${detail ? `: ${detail}` : ''}`);
    }
    return true;
  }

  return false;
}

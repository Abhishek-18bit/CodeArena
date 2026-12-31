import type { NotificationJobPayload } from '@codearena/shared-types';
import { Prisma, PrismaClient } from '@prisma/client';
import { Worker } from 'bullmq';
import type Redis from 'ioredis';
import nodemailer from 'nodemailer';
import { publishRealtimeEvent } from './realtime.publisher.js';

const prisma = new PrismaClient();

function parseSender(raw: string): { name?: string; email: string } {
  const match = raw.match(/^\s*([^<]+?)\s*<([^>]+)>\s*$/);
  if (match?.[1] && match[2]) {
    return { name: match[1].trim(), email: match[2].trim() };
  }
  return { email: raw.trim() };
}

function maskRecipient(email: string): string {
  const atIndex = email.indexOf('@');
  if (atIndex <= 0) return '***';
  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);
  if (local.length <= 2) return `${local[0]}***@${domain}`;
  return `${local.slice(0, 2)}***${local.slice(-1)}@${domain}`;
}

async function sendEmailIfConfigured(toUserId: string, subject: string, body: string) {
  const user = await prisma.user.findUnique({
    where: { id: toUserId },
    select: { email: true },
  });
  if (!user?.email) return;

  const isProduction = process.env.NODE_ENV === 'production';
  const emailFrom = process.env.EMAIL_FROM?.trim() || '';
  const smtpHost = process.env.SMTP_HOST?.trim() || '';
  const smtpUser = process.env.SMTP_USER?.trim() || '';
  const smtpPass = process.env.SMTP_PASS || '';
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const smtpSecure = process.env.SMTP_SECURE === 'true' || smtpPort === 465;
  const brevoApiKey = process.env.BREVO_API_KEY?.trim() || '';
  const resendApiKey = process.env.RESEND_API_KEY?.trim() || '';

  if (smtpHost && smtpUser && smtpPass) {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });
    await transporter.sendMail({
      from: emailFrom || smtpUser,
      to: user.email,
      subject,
      text: body,
    });
    return;
  }

  if (brevoApiKey) {
    if (!emailFrom) {
      throw new Error('EMAIL_FROM must be set when using BREVO_API_KEY');
    }
    const sender = parseSender(emailFrom);
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': brevoApiKey,
      },
      body: JSON.stringify({
        sender,
        to: [{ email: user.email }],
        subject,
        textContent: body,
      }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      const safeDetail = text.replace(/\s+/g, ' ').trim().slice(0, 180);
      throw new Error(
        `Brevo email delivery failed with status ${res.status}${safeDetail ? `: ${safeDetail}` : ''}`,
      );
    }
    return;
  }

  if (resendApiKey) {
    if (!emailFrom) {
      throw new Error('EMAIL_FROM (verified custom domain) must be set when using RESEND_API_KEY');
    }
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: emailFrom,
        to: [user.email],
        subject,
        text: body,
      }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      const safeDetail = text.replace(/\s+/g, ' ').trim().slice(0, 180);
      throw new Error(
        `Resend email delivery failed with status ${res.status}${safeDetail ? `: ${safeDetail}` : ''}`,
      );
    }
    return;
  }

  if (isProduction) {
    throw new Error(
      'Email delivery is not configured on apps/workers. Set SMTP_HOST/SMTP_USER/SMTP_PASS, BREVO_API_KEY + EMAIL_FROM, or RESEND_API_KEY + EMAIL_FROM.',
    );
  }

  // Development-only fallback so local OTP testing works without an external SMTP provider.
  console.log(
    `[workers:email-dev-fallback] To=${maskRecipient(user.email)} | Subject="${subject}"\n${body}`,
  );
}

export function createNotificationWorker(connection: Redis) {
  const worker = new Worker<NotificationJobPayload>(
    'notification',
    async (job) => {
      const { userId, channel, type, title, body, metadata } = job.data;

      if (channel === 'EMAIL') {
        await sendEmailIfConfigured(userId, title, body);
        return;
      }

      if (channel === 'IN_APP') {
        const created = await prisma.notification.create({
          data: {
            userId,
            type,
            title,
            body,
            metadata: metadata ? (metadata as Prisma.InputJsonValue) : undefined,
          },
        });

        await publishRealtimeEvent(connection, {
          room: `user:${userId}`,
          event: 'notification:new',
          payload: {
            id: created.id,
            type: created.type,
            title: created.title,
            body: created.body,
            createdAt: created.createdAt.toISOString(),
          },
        });
      }
    },
    { connection },
  );

  worker.on('failed', (job, err) => {
    console.error(`[workers:notification] Job ${job?.id} failed:`, err.message);
  });

  return worker;
}

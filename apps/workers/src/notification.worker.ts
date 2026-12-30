import type { NotificationJobPayload } from '@codearena/shared-types';
import { Prisma, PrismaClient } from '@prisma/client';
import { Worker } from 'bullmq';
import type Redis from 'ioredis';
import { publishRealtimeEvent } from './realtime.publisher.js';

const prisma = new PrismaClient();

async function sendEmailIfConfigured(toUserId: string, subject: string, body: string) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.log(`[workers:email-fallback] To user=${toUserId} | Subject="${subject}"`);
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: toUserId },
    select: { email: true },
  });
  if (!user?.email) return;

  await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || 'CodeArena <noreply@codearena.dev>',
      to: [user.email],
      subject,
      text: body,
    }),
  });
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

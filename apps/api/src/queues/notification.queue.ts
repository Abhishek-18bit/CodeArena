import { Queue } from 'bullmq';
import type { NotificationJobPayload } from '@codearena/shared-types';
import { redis } from '../config/redis.js';

export const NOTIFICATION_QUEUE_NAME = 'notification';

export const notificationQueue = new Queue<NotificationJobPayload>(NOTIFICATION_QUEUE_NAME, {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 1000,
    },
    removeOnComplete: 100,
    removeOnFail: 500,
  },
});

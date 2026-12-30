import dotenv from 'dotenv';
import path from 'node:path';
import Redis from 'ioredis';

dotenv.config();
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

import { createExecutionWorker } from './execution.worker.js';
import { createNotificationWorker } from './notification.worker.js';

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });

const executionWorker = createExecutionWorker(connection);
const notificationWorker = createNotificationWorker(connection);

console.log('[workers] CodeArena background workers started');

async function shutdown(signal: string) {
  console.log(`[workers] Received ${signal}, shutting down...`);
  await Promise.allSettled([
    executionWorker.close(),
    notificationWorker.close(),
    connection.quit(),
  ]);
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

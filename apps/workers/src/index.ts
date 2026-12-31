import http from 'node:http';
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

const healthPort = process.env.PORT ? Number(process.env.PORT) : null;
const healthServer = healthPort
  ? http.createServer((req, res) => {
      if (req.url === '/health' || req.url === '/') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            status: 'ok',
            service: 'codearena-workers',
            redis: connection.status,
          }),
        );
        return;
      }
      res.writeHead(404);
      res.end('Not Found');
    })
  : null;

if (healthServer && healthPort) {
  healthServer.listen(healthPort, '0.0.0.0', () => {
    console.log(`[workers] Health endpoint listening on :${healthPort}/health`);
  });
}

console.log('[workers] CodeArena background workers started');

async function shutdown(signal: string) {
  console.log(`[workers] Received ${signal}, shutting down...`);
  if (healthServer) {
    await new Promise<void>((resolve) => healthServer.close(() => resolve()));
  }
  await Promise.allSettled([
    executionWorker.close(),
    notificationWorker.close(),
    connection.quit(),
  ]);
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

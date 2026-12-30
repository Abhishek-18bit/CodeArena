import { createServer } from 'node:http';
import { createApp } from './app.js';
import { prisma } from './config/database.js';
import { env } from './config/environment.js';
import { redis } from './config/redis.js';
import { closeSocketServer, initSocketServer } from './sockets/socket.js';

const app = createApp();
const httpServer = createServer(app);
initSocketServer(httpServer);

httpServer.listen(env.PORT, () => {
  console.log(`[api] CodeArena API listening on http://localhost:${env.PORT}`);
});

async function shutdown(signal: string) {
  console.log(`[api] Received ${signal}, shutting down...`);
  httpServer.close();
  await Promise.allSettled([closeSocketServer(), prisma.$disconnect(), redis.quit()]);
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

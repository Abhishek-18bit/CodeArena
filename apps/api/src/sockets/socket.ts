import type { Server as HttpServer } from 'node:http';
import type { RealtimeBridgeMessage } from '@codearena/shared-types';
import Redis from 'ioredis';
import { Server as SocketIOServer } from 'socket.io';
import { prisma } from '../config/database.js';
import { env } from '../config/environment.js';
import { verifyAccessToken } from '../shared/crypto.js';

export const REALTIME_REDIS_CHANNEL = 'codearena:realtime';

let io: SocketIOServer | null = null;
let subscriber: Redis | null = null;

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.corsOrigins,
      credentials: true,
    },
  });

  // Authenticate every socket connection via JWT
  io.use((socket, next) => {
    const authToken =
      (socket.handshake.auth?.token as string | undefined) ||
      socket.handshake.headers.authorization?.replace(/^Bearer\s+/i, '');

    if (!authToken) {
      next(new Error('UNAUTHORIZED'));
      return;
    }

    try {
      const user = verifyAccessToken(authToken);
      socket.data.user = {
        userId: user.sub,
        email: user.email,
        roles: user.roles,
      };
      next();
    } catch {
      next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.user?.userId as string | undefined;
    if (userId) {
      void socket.join(`user:${userId}`);
    }

    socket.on('subscribe:submission', async (submissionId: string) => {
      if (!userId || typeof submissionId !== 'string') return;
      const submission = await prisma.submission.findUnique({
        where: { id: submissionId },
        select: { userId: true },
      });

      if (submission && submission.userId === userId) {
        await socket.join(`submission:${submissionId}`);
      }
    });

    socket.on('subscribe:contest', async (contestId: string) => {
      if (typeof contestId !== 'string') return;
      await socket.join(`contest:${contestId}`);
    });

    socket.on('subscribe:duel', async (duelId: string) => {
      if (typeof duelId !== 'string') return;
      await socket.join(`duel:${duelId}`);
    });

    socket.on('subscribe:interview', async (code: string) => {
      if (!userId || typeof code !== 'string') return;
      await socket.join(`interview:${code.toUpperCase()}`);
    });

    socket.on(
      'interview:code_sync',
      (payload: { code: string; language: string; sourceCode: string }) => {
        if (!userId || !payload?.code) return;
        const roomCode = payload.code.toUpperCase();
        socket.to(`interview:${roomCode}`).emit('interview:code_sync', {
          code: roomCode,
          language: payload.language,
          sourceCode: payload.sourceCode,
          senderId: userId,
        });
      },
    );
  });

  // Subscribe to Redis Pub/Sub events published by background workers
  subscriber = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null, lazyConnect: true });
  subscriber.on('error', () => {
    // Prevent unhandled Redis connection errors when Redis is offline
  });
  void subscriber.connect().then(() => subscriber?.subscribe(REALTIME_REDIS_CHANNEL)).catch(() => {});
  subscriber.on('message', (_channel, rawMessage) => {
    if (!io) return;
    try {
      const parsed = JSON.parse(rawMessage) as RealtimeBridgeMessage;
      io.to(parsed.room).emit(parsed.event, parsed.payload);
    } catch {
      // Ignore malformed pubsub messages
    }
  });

  return io;
}

export function getSocketServer(): SocketIOServer | null {
  return io;
}

export async function closeSocketServer(): Promise<void> {
  await Promise.allSettled([
    subscriber ? subscriber.quit() : Promise.resolve(),
    io ? io.close() : Promise.resolve(),
  ]);
}

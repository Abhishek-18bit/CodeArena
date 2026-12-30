import Redis from 'ioredis';
import { env } from './environment.js';

export const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
  lazyConnect: true,
  connectTimeout: 2500,
});

redis.on('error', () => {
  // Handled gracefully by healthcheck and queue consumers
});

export async function checkRedisHealth(): Promise<boolean> {
  try {
    if (redis.status === 'wait') {
      await Promise.race([
        redis.connect(),
        new Promise<void>((_, reject) => setTimeout(() => reject(new Error('timeout')), 2500)),
      ]);
    }
    if (redis.status !== 'ready') {
      return false;
    }
    const pong = await Promise.race([
      redis.ping(),
      new Promise<string>((_, reject) => setTimeout(() => reject(new Error('timeout')), 2500)),
    ]);
    return pong === 'PONG';
  } catch {
    return false;
  }
}

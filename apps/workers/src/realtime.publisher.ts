import type { RealtimeBridgeMessage } from '@codearena/shared-types';
import type Redis from 'ioredis';

const REALTIME_REDIS_CHANNEL = 'codearena:realtime';

export async function publishRealtimeEvent(
  redis: Redis,
  message: RealtimeBridgeMessage,
): Promise<void> {
  await redis.publish(REALTIME_REDIS_CHANNEL, JSON.stringify(message));
}

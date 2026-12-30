import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { checkDatabaseHealth } from '../config/database.js';
import { checkRedisHealth } from '../config/redis.js';

vi.mock('../config/database.js', () => ({
  prisma: {},
  checkDatabaseHealth: vi.fn(),
}));

vi.mock('../config/redis.js', () => ({
  redis: {},
  checkRedisHealth: vi.fn(),
}));

describe('App Health & Security Headers', () => {
  const app = createApp();

  it('returns 200 on GET /api/v1/health when Postgres and Redis are up', async () => {
    vi.mocked(checkDatabaseHealth).mockResolvedValue(true);
    vi.mocked(checkRedisHealth).mockResolvedValue(true);

    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('returns 503 on GET /api/v1/health when a dependency is down', async () => {
    vi.mocked(checkDatabaseHealth).mockResolvedValue(true);
    vi.mocked(checkRedisHealth).mockResolvedValue(false);

    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(503);
    expect(res.body.data.status).toBe('degraded');
  });
});

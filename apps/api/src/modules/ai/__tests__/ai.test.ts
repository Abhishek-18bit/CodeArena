import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { Difficulty, Language, RoleName } from '@codearena/shared-types';
import { createApp } from '../../../app.js';
import { createRateLimiter } from '../../../middleware/rateLimit.js';
import { signAccessToken } from '../../../shared/crypto.js';
import { analyticsService } from '../../analytics/analytics.service.js';
import { aiRepository } from '../ai.repository.js';

vi.mock('../ai.repository.js', () => ({
  aiRepository: {
    findProblemForHint: vi.fn(),
    findUnsolvedProblemsByTopics: vi.fn(),
  },
}));

vi.mock('../../analytics/analytics.service.js', () => ({
  analyticsService: {
    getTopics: vi.fn(),
    getDashboard: vi.fn(),
  },
}));

describe('AI Assistance API & Rate Limiting', () => {
  const app = createApp();
  const userId = '11111111-1111-1111-1111-111111111111';
  const problemId = '22222222-2222-2222-2222-222222222222';
  const token = signAccessToken({
    sub: userId,
    email: 'student@codearena.dev',
    roles: [RoleName.STUDENT],
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requires authentication for /api/v1/ai/hint', async () => {
    const res = await request(app).post('/api/v1/ai/hint').send({
      problemId,
      language: Language.PYTHON,
    });
    expect(res.status).toBe(401);
  });

  it('generates a non-spoiling hint for a published problem', async () => {
    vi.mocked(aiRepository.findProblemForHint).mockResolvedValue({
      id: problemId,
      slug: 'two-sum',
      title: 'Two Sum',
      description: 'Find two numbers summing to target.',
      constraints: '',
      difficulty: Difficulty.EASY,
      problemTags: [{ tag: { name: 'Hashing', slug: 'hashing' } }],
    });

    const res = await request(app)
      .post('/api/v1/ai/hint')
      .set('Authorization', `Bearer ${token}`)
      .send({
        problemId,
        language: Language.PYTHON,
        sourceCode: 'def solve(): pass',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.content).toBeTypeOf('string');
  });

  it('recommends unsolved problems targeting weak topics', async () => {
    vi.mocked(analyticsService.getTopics).mockResolvedValue([
      {
        tagId: 't1',
        name: 'Dynamic Programming',
        slug: 'dynamic-programming',
        solvedCount: 0,
        submissionsCount: 4,
        acceptanceRate: 25,
      },
    ]);
    vi.mocked(aiRepository.findUnsolvedProblemsByTopics).mockResolvedValue([
      {
        id: 'p-dp-1',
        slug: 'climbing-stairs',
        title: 'Climbing Stairs',
        difficulty: Difficulty.EASY,
        problemTags: [{ tag: { name: 'Dynamic Programming', slug: 'dynamic-programming' } }],
      },
    ]);

    const res = await request(app)
      .get('/api/v1/ai/recommendations')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].slug).toBe('climbing-stairs');
  });

  it('enforces rate limiting with 429 RATE_LIMITED', () => {
    const limiter = createRateLimiter({ windowMs: 60_000, maxRequests: 2 });
    const next = vi.fn();
    const req = { user: { userId } } as never;

    limiter(req, {} as never, next);
    limiter(req, {} as never, next);
    limiter(req, {} as never, next);

    expect(next).toHaveBeenCalledTimes(3);
    const thirdArg = next.mock.calls[2]?.[0] as { statusCode?: number; code?: string };
    expect(thirdArg.statusCode).toBe(429);
    expect(thirdArg.code).toBe('RATE_LIMITED');
  });
});

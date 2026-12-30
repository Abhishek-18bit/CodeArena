import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { Difficulty, RoleName } from '@codearena/shared-types';
import { createApp } from '../../../app.js';
import { signAccessToken } from '../../../shared/crypto.js';
import { analyticsRepository } from '../analytics.repository.js';

vi.mock('../analytics.repository.js', () => ({
  analyticsRepository: {
    getSubmitSubmissionsWithProblem: vi.fn(),
    getUserActivities: vi.fn(),
  },
}));

describe('Analytics API', () => {
  const app = createApp();
  const userId = '11111111-1111-1111-1111-111111111111';
  const token = signAccessToken({
    sub: userId,
    email: 'student@codearena.dev',
    roles: [RoleName.STUDENT],
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requires authentication for /api/v1/analytics/dashboard', async () => {
    const res = await request(app).get('/api/v1/analytics/dashboard');
    expect(res.status).toBe(401);
  });

  it('computes solved counts, acceptance rate, and streaks', async () => {
    const today = new Date();
    const yesterday = new Date(Date.now() - 86_400_000);

    vi.mocked(analyticsRepository.getSubmitSubmissionsWithProblem).mockResolvedValue([
      {
        problemId: 'p1',
        verdict: 'ACCEPTED',
        problem: {
          difficulty: Difficulty.EASY,
          problemTags: [{ tag: { id: 't1', name: 'Arrays', slug: 'arrays' } }],
        },
      },
      {
        problemId: 'p1',
        verdict: 'WRONG_ANSWER',
        problem: {
          difficulty: Difficulty.EASY,
          problemTags: [{ tag: { id: 't1', name: 'Arrays', slug: 'arrays' } }],
        },
      },
      {
        problemId: 'p2',
        verdict: 'ACCEPTED',
        problem: {
          difficulty: Difficulty.MEDIUM,
          problemTags: [{ tag: { id: 't2', name: 'Trees', slug: 'trees' } }],
        },
      },
    ]);

    vi.mocked(analyticsRepository.getUserActivities).mockResolvedValue([
      { activityDate: yesterday, submissionsCount: 2, acceptedCount: 1 },
      { activityDate: today, submissionsCount: 1, acceptedCount: 1 },
    ]);

    const res = await request(app)
      .get('/api/v1/analytics/dashboard')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      totalSolved: 2,
      easySolved: 1,
      mediumSolved: 1,
      hardSolved: 0,
      totalSubmissions: 3,
      acceptedSubmissions: 2,
      acceptanceRate: 67,
      currentStreak: 2,
      longestStreak: 2,
    });
  });

  it('aggregates topic-wise analytics', async () => {
    vi.mocked(analyticsRepository.getSubmitSubmissionsWithProblem).mockResolvedValue([
      {
        problemId: 'p1',
        verdict: 'ACCEPTED',
        problem: {
          difficulty: Difficulty.EASY,
          problemTags: [{ tag: { id: 't1', name: 'Arrays', slug: 'arrays' } }],
        },
      },
      {
        problemId: 'p2',
        verdict: 'WRONG_ANSWER',
        problem: {
          difficulty: Difficulty.MEDIUM,
          problemTags: [{ tag: { id: 't1', name: 'Arrays', slug: 'arrays' } }],
        },
      },
    ]);

    const res = await request(app)
      .get('/api/v1/analytics/topics')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([
      {
        tagId: 't1',
        name: 'Arrays',
        slug: 'arrays',
        solvedCount: 1,
        submissionsCount: 2,
        acceptanceRate: 50,
      },
    ]);
  });
});

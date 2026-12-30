import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { Difficulty, RoleName } from '@codearena/shared-types';
import { createApp } from '../../../app.js';
import { signAccessToken } from '../../../shared/crypto.js';
import { contestsRepository } from '../contests.repository.js';

vi.mock('../contests.repository.js', () => ({
  contestsRepository: {
    list: vi.fn(),
    findByIdOrSlug: vi.fn(),
    findRegistration: vi.fn(),
    registerParticipant: vi.fn(),
    getLeaderboard: vi.fn(),
    createContest: vi.fn(),
  },
}));

describe('Contests API & Scoring Rules', () => {
  const app = createApp();
  const userId = '11111111-1111-1111-1111-111111111111';
  const contestId = '44444444-4444-4444-4444-444444444444';

  const studentToken = signAccessToken({
    sub: userId,
    email: 'student@codearena.dev',
    roles: [RoleName.STUDENT],
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('hides contest problems while contest is UPCOMING for non-admins', async () => {
    const startsAt = new Date(Date.now() + 3_600_000);
    const endsAt = new Date(Date.now() + 7_200_000);

    vi.mocked(contestsRepository.findByIdOrSlug).mockResolvedValue({
      id: contestId,
      title: 'Weekly Contest #1',
      slug: 'weekly-1',
      description: 'Test',
      startsAt,
      endsAt,
      penaltyPerWrongMinutes: 10,
      createdAt: new Date(),
      updatedAt: new Date(),
      _count: { participants: 5 },
      participants: [],
      problems: [
        {
          id: 'cp-1',
          contestId,
          problemId: 'p1',
          orderIndex: 0,
          points: 100,
          problem: {
            id: 'p1',
            slug: 'two-sum',
            title: 'Two Sum',
            difficulty: Difficulty.EASY,
          },
        },
      ],
    });

    const res = await request(app)
      .get(`/api/v1/contests/${contestId}`)
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('UPCOMING');
    expect(res.body.data.problems).toEqual([]);
  });

  it('prevents duplicate contest registrations with 409 CONFLICT', async () => {
    vi.mocked(contestsRepository.findByIdOrSlug).mockResolvedValue({
      id: contestId,
      title: 'Weekly Contest #1',
      slug: 'weekly-1',
      description: '',
      startsAt: new Date(Date.now() + 3_600_000),
      endsAt: new Date(Date.now() + 7_200_000),
      penaltyPerWrongMinutes: 10,
      createdAt: new Date(),
      updatedAt: new Date(),
      _count: { participants: 1 },
      participants: [{ id: 'part-1' }],
      problems: [],
    });
    vi.mocked(contestsRepository.findRegistration).mockResolvedValue({
      id: 'part-1',
      contestId,
      userId,
      score: 0,
      solvedCount: 0,
      penaltyMinutes: 0,
      registeredAt: new Date(),
    });

    const res = await request(app)
      .post(`/api/v1/contests/${contestId}/register`)
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('returns ranked leaderboard entries', async () => {
    vi.mocked(contestsRepository.findByIdOrSlug).mockResolvedValue({
      id: contestId,
      title: 'Weekly Contest #1',
      slug: 'weekly-1',
      description: '',
      startsAt: new Date(Date.now() - 3_600_000),
      endsAt: new Date(Date.now() + 3_600_000),
      penaltyPerWrongMinutes: 10,
      createdAt: new Date(),
      updatedAt: new Date(),
      _count: { participants: 2 },
      participants: [],
      problems: [],
    });

    vi.mocked(contestsRepository.getLeaderboard).mockResolvedValue([
      {
        id: 'p-1',
        contestId,
        userId: 'u1',
        score: 300,
        solvedCount: 3,
        penaltyMinutes: 45,
        registeredAt: new Date(),
        user: { id: 'u1', name: 'Alice' },
      },
      {
        id: 'p-2',
        contestId,
        userId: 'u2',
        score: 200,
        solvedCount: 2,
        penaltyMinutes: 20,
        registeredAt: new Date(),
        user: { id: 'u2', name: 'Bob' },
      },
    ]);

    const res = await request(app).get(`/api/v1/contests/${contestId}/leaderboard`);
    expect(res.status).toBe(200);
    expect(res.body.data[0]).toMatchObject({ rank: 1, name: 'Alice', score: 300 });
    expect(res.body.data[1]).toMatchObject({ rank: 2, name: 'Bob', score: 200 });
  });

  it('forbids non-admins from creating contests', async () => {
    const res = await request(app)
      .post('/api/v1/contests')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        title: 'Unauthorized Contest',
        slug: 'unauth-contest',
        startsAt: new Date(Date.now() + 3_600_000).toISOString(),
        endsAt: new Date(Date.now() + 7_200_000).toISOString(),
        problems: [{ problemId: '22222222-2222-2222-2222-222222222222' }],
      });

    expect(res.status).toBe(403);
  });
});

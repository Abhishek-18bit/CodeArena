import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { RoleName } from '@codearena/shared-types';
import { createApp } from '../../../app.js';
import { signAccessToken } from '../../../shared/crypto.js';
import { duelsRepository } from '../../duels/duels.repository.js';
import { discussionsRepository } from '../discussions.repository.js';

vi.mock('../discussions.repository.js', () => ({
  discussionsRepository: {
    listByProblem: vi.fn(),
    create: vi.fn(),
    toggleUpvote: vi.fn(),
  },
}));

vi.mock('../../duels/duels.repository.js', () => ({
  duelsRepository: {
    listOpen: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    join: vi.fn(),
  },
}));

describe('Discussions & 1v1 Duels API', () => {
  const app = createApp();
  const userId = '11111111-1111-1111-1111-111111111111';
  const opponentId = '88888888-8888-8888-8888-888888888888';
  const problemId = '22222222-2222-2222-2222-222222222222';
  const duelId = '99999999-9999-9999-9999-999999999999';

  const userToken = signAccessToken({
    sub: userId,
    email: 'user1@codearena.dev',
    roles: [RoleName.STUDENT],
  });
  const opponentToken = signAccessToken({
    sub: opponentId,
    email: 'user2@codearena.dev',
    roles: [RoleName.STUDENT],
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists and posts problem discussions', async () => {
    vi.mocked(discussionsRepository.create).mockResolvedValue({
      id: 'd1',
      problemId,
      userId,
      title: 'O(n) HashMap',
      content: 'Store visited complements in a map.',
      language: 'cpp',
      upvotes: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
      user: { id: userId, name: 'Coder One' },
    });

    const res = await request(app)
      .post(`/api/v1/problems/${problemId}/discussions`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'O(n) HashMap',
        content: 'Store visited complements in a map.',
        language: 'cpp',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.authorName).toBe('Coder One');
  });

  it('prevents creator from joining their own 1v1 duel and allows opponent to join', async () => {
    vi.mocked(duelsRepository.findById).mockResolvedValue({
      id: duelId,
      problemId,
      creatorId: userId,
      opponentId: null,
      winnerId: null,
      status: 'WAITING',
      createdAt: new Date(),
      startedAt: null,
      endedAt: null,
      problem: { title: 'Two Sum' },
    });

    const selfJoin = await request(app)
      .post(`/api/v1/duels/${duelId}/join`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(selfJoin.status).toBe(400);

    vi.mocked(duelsRepository.join).mockResolvedValue({
      id: duelId,
      problemId,
      creatorId: userId,
      opponentId,
      winnerId: null,
      status: 'LIVE',
      createdAt: new Date(),
      startedAt: new Date(),
      endedAt: null,
      problem: { title: 'Two Sum' },
    });

    const validJoin = await request(app)
      .post(`/api/v1/duels/${duelId}/join`)
      .set('Authorization', `Bearer ${opponentToken}`);
    expect(validJoin.status).toBe(200);
    expect(validJoin.body.data.status).toBe('LIVE');
  });
});

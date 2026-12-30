import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { Difficulty, RoleName } from '@codearena/shared-types';
import { createApp } from '../../../app.js';
import { signAccessToken } from '../../../shared/crypto.js';
import { problemsRepository } from '../problems.repository.js';

vi.mock('../problems.repository.js', () => ({
  problemsRepository: {
    listPublished: vi.fn(),
    findPublishedByIdOrSlug: vi.fn(),
    findById: vi.fn(),
    findSampleTestCases: vi.fn(),
    addBookmark: vi.fn(),
    removeBookmark: vi.fn(),
    createProblem: vi.fn(),
    updateProblem: vi.fn(),
    deleteProblem: vi.fn(),
  },
}));

describe('Problems API & Security', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists published problems with pagination', async () => {
    vi.mocked(problemsRepository.listPublished).mockResolvedValue({
      total: 1,
      items: [
        {
          id: '22222222-2222-2222-2222-222222222222',
          slug: 'two-sum',
          title: 'Two Sum',
          difficulty: Difficulty.EASY,
          problemTags: [{ tag: { id: 't1', name: 'Arrays', slug: 'arrays' } }],
          bookmarks: [],
        },
      ],
    });

    const res = await request(app).get('/api/v1/problems?difficulty=EASY');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].slug).toBe('two-sum');
  });

  it('returns problem detail without referenceSolution or hidden test cases', async () => {
    vi.mocked(problemsRepository.findPublishedByIdOrSlug).mockResolvedValue({
      id: '22222222-2222-2222-2222-222222222222',
      slug: 'two-sum',
      title: 'Two Sum',
      description: 'Find two indices...',
      constraints: '2 <= n <= 10^4',
      difficulty: Difficulty.EASY,
      timeLimitMs: 2000,
      memoryLimitKb: 262144,
      problemTags: [],
      testCases: [
        { id: 'tc-1', input: '2 7\n9', expectedOutput: '0 1', orderIndex: 0 },
      ],
      bookmarks: [],
    });

    const res = await request(app).get('/api/v1/problems/two-sum');
    expect(res.status).toBe(200);
    expect(res.body.data.referenceSolution).toBeUndefined();
    expect(res.body.data.sampleTestCases).toHaveLength(1);
  });

  it('requires authentication to bookmark a problem', async () => {
    const res = await request(app).post('/api/v1/problems/22222222-2222-2222-2222-222222222222/bookmark');
    expect(res.status).toBe(401);
  });

  it('forbids non-admin users from creating problems', async () => {
    const studentToken = signAccessToken({
      sub: '11111111-1111-1111-1111-111111111111',
      email: 'student@codearena.dev',
      roles: [RoleName.STUDENT],
    });

    const res = await request(app)
      .post('/api/v1/problems')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        slug: 'new-problem',
        title: 'New Problem',
        description: 'A valid problem description.',
        difficulty: Difficulty.EASY,
        testCases: [{ input: '1', expectedOutput: '1', isHidden: false, orderIndex: 0 }],
      });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('allows PLATFORM_ADMIN to create a problem', async () => {
    const adminToken = signAccessToken({
      sub: '11111111-1111-1111-1111-111111111111',
      email: 'admin@codearena.dev',
      roles: [RoleName.PLATFORM_ADMIN],
    });

    vi.mocked(problemsRepository.createProblem).mockResolvedValue({
      id: '33333333-3333-3333-3333-333333333333',
      slug: 'new-problem',
      title: 'New Problem',
      description: 'A valid problem description.',
      constraints: '',
      difficulty: Difficulty.EASY,
      timeLimitMs: 2000,
      memoryLimitKb: 262144,
      isPublished: true,
      referenceSolution: null,
      currentVersionId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      versions: [],
      problemTags: [],
    });

    const res = await request(app)
      .post('/api/v1/problems')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        slug: 'new-problem',
        title: 'New Problem',
        description: 'A valid problem description.',
        difficulty: Difficulty.EASY,
        isPublished: true,
        testCases: [{ input: '1', expectedOutput: '1', isHidden: false, orderIndex: 0 }],
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.slug).toBe('new-problem');
  });
});

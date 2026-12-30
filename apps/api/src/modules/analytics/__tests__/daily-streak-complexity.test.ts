import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { Difficulty, Language, RoleName } from '@codearena/shared-types';
import { createApp } from '../../../app.js';
import { signAccessToken } from '../../../shared/crypto.js';
import { problemsRepository } from '../../problems/problems.repository.js';
import { analyticsRepository } from '../analytics.repository.js';

vi.mock('../analytics.repository.js', () => ({
  analyticsRepository: {
    getSubmitSubmissionsWithProblem: vi.fn(),
    getUserActivities: vi.fn(),
    getAchievementsWithUserUnlocks: vi.fn(),
    getUserStreakMeta: vi.fn(),
    activateFreezeForDate: vi.fn(),
  },
}));

vi.mock('../../problems/problems.repository.js', () => ({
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
    findEditorialWithSolveStatus: vi.fn(),
    listDailyCandidates: vi.fn(),
    hasAcceptedProblemOnDate: vi.fn(),
  },
}));

describe('Daily Challenge, Streak Freeze & AI Complexity Analyzer', () => {
  const app = createApp();
  const userId = '11111111-1111-1111-1111-111111111111';
  const problemId = '22222222-2222-2222-2222-222222222222';
  const token = signAccessToken({
    sub: userId,
    email: 'coder@codearena.dev',
    roles: [RoleName.STUDENT],
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('serves deterministic daily challenge problem and tracks solvedToday', async () => {
    vi.mocked(problemsRepository.listDailyCandidates).mockResolvedValue([
      {
        id: problemId,
        slug: 'two-sum',
        title: 'Two Sum',
        difficulty: Difficulty.EASY,
        problemTags: [{ tag: { id: 't1', name: 'Arrays', slug: 'arrays' } }],
        bookmarks: [],
      },
    ]);
    vi.mocked(problemsRepository.hasAcceptedProblemOnDate).mockResolvedValue(true);

    const res = await request(app)
      .get('/api/v1/problems/daily')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.bonusXp).toBe(50);
    expect(res.body.data.solvedToday).toBe(true);
    expect(res.body.data.problem.slug).toBe('two-sum');
  });

  it('activates a streak freeze and rejects when freezes are exhausted', async () => {
    const twoDaysAgo = new Date(Date.now() - 2 * 86_400_000);
    const yesterday = new Date(Date.now() - 86_400_000);

    vi.mocked(analyticsRepository.activateFreezeForDate).mockResolvedValue({ ok: true });
    vi.mocked(analyticsRepository.getUserStreakMeta).mockResolvedValue({
      id: userId,
      xp: 120,
      streakFreezes: 1,
    });
    vi.mocked(analyticsRepository.getUserActivities).mockResolvedValue([
      { activityDate: twoDaysAgo, submissionsCount: 2, acceptedCount: 1, isFreeze: false },
      { activityDate: yesterday, submissionsCount: 0, acceptedCount: 0, isFreeze: true },
    ]);

    const res = await request(app)
      .post('/api/v1/analytics/streak-freeze')
      .set('Authorization', `Bearer ${token}`)
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.data.streakFreezes).toBe(1);
    expect(res.body.data.currentStreak).toBe(2);
    expect(res.body.data.frozenDates).toHaveLength(1);

    vi.mocked(analyticsRepository.activateFreezeForDate).mockResolvedValue({
      ok: false,
      reason: 'NO_FREEZES',
    });

    const emptyRes = await request(app)
      .post('/api/v1/analytics/streak-freeze')
      .set('Authorization', `Bearer ${token}`)
      .send({});

    expect(emptyRes.status).toBe(400);
  });

  it('estimates Big-O time and space complexity for submitted code', async () => {
    const code = `
      unordered_map<int, int> seen;
      for (int i = 0; i < n; i++) {
        for (int j = i + 1; j < n; j++) {
          if (arr[i] + arr[j] == target) return 1;
        }
      }
    `;

    const res = await request(app)
      .post('/api/v1/ai/analyze-complexity')
      .set('Authorization', `Bearer ${token}`)
      .send({ language: Language.CPP, sourceCode: code });

    expect(res.status).toBe(200);
    expect(res.body.data.timeComplexity).toBe('O(n^2)');
    expect(res.body.data.spaceComplexity).toBe('O(n)');
    expect(res.body.data.suggestions.length).toBeGreaterThan(0);
  });
});

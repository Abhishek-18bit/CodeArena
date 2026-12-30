import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { Difficulty, ExecutionMode, Language, RoleName, Verdict } from '@codearena/shared-types';
import { SubmissionLanguage as PrismaLanguage, Verdict as PrismaVerdict } from '@prisma/client';
import { createApp } from '../../../app.js';
import { submissionQueue } from '../../../queues/submission.queue.js';
import { signAccessToken } from '../../../shared/crypto.js';
import { aiRepository } from '../../ai/ai.repository.js';
import { submissionsRepository } from '../submissions.repository.js';

vi.mock('../../ai/ai.repository.js', () => ({
  aiRepository: {
    findProblemForHint: vi.fn(),
    findProblemWithSampleCases: vi.fn(),
    findUnsolvedProblemsByTopics: vi.fn(),
  },
}));

vi.mock('../submissions.repository.js', () => ({
  submissionsRepository: {
    findPublishedProblemById: vi.fn(),
    createSubmission: vi.fn(),
    findActiveContestParticipation: vi.fn(),
    listByUser: vi.fn(),
    findById: vi.fn(),
    findResultsBySubmissionId: vi.fn(),
    listReviews: vi.fn(),
    createReview: vi.fn(),
    findAcceptedMetricsForBenchmark: vi.fn(),
  },
}));

vi.mock('../../../queues/submission.queue.js', () => ({
  SUBMISSION_QUEUE_NAME: 'submission',
  submissionQueue: {
    add: vi.fn(),
    getJobCounts: vi.fn(),
  },
}));

describe('Progressive Hints, Edge Cases, Benchmarks & SQL Mode', () => {
  const app = createApp();
  const userId = '11111111-1111-1111-1111-111111111111';
  const problemId = '22222222-2222-2222-2222-222222222222';
  const submissionId = '33333333-3333-3333-3333-333333333333';

  const token = signAccessToken({
    sub: userId,
    email: 'coder@codearena.dev',
    roles: [RoleName.STUDENT],
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('serves tiered progressive hints and corner test case generation', async () => {
    vi.mocked(aiRepository.findProblemForHint).mockResolvedValue({
      id: problemId,
      slug: 'two-sum',
      title: 'Two Sum',
      description: 'Find indices of two numbers.',
      constraints: '2 <= n <= 10^4',
      difficulty: Difficulty.EASY,
      problemTags: [{ tag: { name: 'Hashing', slug: 'hashing' } }],
    });

    const tier1Res = await request(app)
      .post('/api/v1/ai/hint')
      .set('Authorization', `Bearer ${token}`)
      .send({ problemId, language: Language.CPP, tier: 1 });

    const tier3Res = await request(app)
      .post('/api/v1/ai/hint')
      .set('Authorization', `Bearer ${token}`)
      .send({ problemId, language: Language.CPP, tier: 3 });

    expect(tier1Res.status).toBe(200);
    expect(tier3Res.status).toBe(200);
    expect(tier1Res.body.data.content).toContain('Hint 1');
    expect(tier3Res.body.data.content).toContain('Hint 3');

    vi.mocked(aiRepository.findProblemWithSampleCases).mockResolvedValue({
      id: problemId,
      title: 'Two Sum',
      description: 'Find indices.',
      constraints: '2 <= n <= 10^4',
      difficulty: Difficulty.EASY,
      problemTags: [{ tag: { name: 'Arrays' } }],
      testCases: [{ input: '4\n2 7 11 15\n9' }],
    });

    const edgeRes = await request(app)
      .post('/api/v1/ai/generate-test-cases')
      .set('Authorization', `Bearer ${token}`)
      .send({ problemId, count: 4 });

    expect(edgeRes.status).toBe(200);
    expect(edgeRes.body.data).toHaveLength(4);
    expect(edgeRes.body.data[0].stdin).toBeTruthy();
  });

  it('computes runtime and memory percentile benchmarks for accepted submissions', async () => {
    vi.mocked(submissionsRepository.findById).mockResolvedValue({
      id: submissionId,
      userId,
      problemId,
      mode: ExecutionMode.SUBMIT,
      language: PrismaLanguage.CPP,
      sourceCode: 'int main() { return 0; }',
      stdin: null,
      verdict: PrismaVerdict.ACCEPTED,
      executionTimeMs: 12,
      memoryKb: 2048,
      compileOutput: null,
      createdAt: new Date(),
    });

    vi.mocked(submissionsRepository.findAcceptedMetricsForBenchmark).mockResolvedValue([
      { id: 's1', executionTimeMs: 8, memoryKb: 1800 },
      { id: 's2', executionTimeMs: 12, memoryKb: 2048 },
      { id: 's3', executionTimeMs: 24, memoryKb: 4096 },
      { id: 's4', executionTimeMs: 40, memoryKb: 8192 },
    ]);

    const res = await request(app)
      .get(`/api/v1/submissions/${submissionId}/benchmarks`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.runtimePercentile).toBe(75);
    expect(res.body.data.memoryPercentile).toBe(75);
    expect(res.body.data.fastestMs).toBe(8);
    expect(res.body.data.histogram).toHaveLength(5);
  });

  it('queues SQL practice code execution cleanly', async () => {
    vi.mocked(submissionsRepository.findPublishedProblemById).mockResolvedValue({
      id: problemId,
      currentVersionId: 'ver-1',
    });
    vi.mocked(submissionsRepository.createSubmission).mockResolvedValue({
      id: submissionId,
      verdict: PrismaVerdict.PENDING,
    });
    vi.mocked(submissionQueue.add).mockResolvedValue({} as never);

    const res = await request(app)
      .post('/api/v1/submissions/run')
      .set('Authorization', `Bearer ${token}`)
      .send({
        problemId,
        language: Language.SQL,
        sourceCode: 'SELECT name FROM users ORDER BY id;',
      });

    expect(res.status).toBe(202);
    expect(res.body.data.status).toBe(Verdict.PENDING);
  });
});

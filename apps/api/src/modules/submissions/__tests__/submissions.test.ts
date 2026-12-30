import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { Language, RoleName, Verdict } from '@codearena/shared-types';
import { createApp } from '../../../app.js';
import { submissionQueue } from '../../../queues/submission.queue.js';
import { signAccessToken } from '../../../shared/crypto.js';
import { submissionsRepository } from '../submissions.repository.js';

vi.mock('../submissions.repository.js', () => ({
  submissionsRepository: {
    findPublishedProblemById: vi.fn(),
    createSubmission: vi.fn(),
    listByUser: vi.fn(),
    findById: vi.fn(),
    findResultsBySubmissionId: vi.fn(),
  },
}));

vi.mock('../../../queues/submission.queue.js', () => ({
  SUBMISSION_QUEUE_NAME: 'submission',
  submissionQueue: {
    add: vi.fn(),
  },
}));

describe('Submissions API & Isolation', () => {
  const app = createApp();
  const userId = '11111111-1111-1111-1111-111111111111';
  const problemId = '22222222-2222-2222-2222-222222222222';
  const submissionId = '33333333-3333-3333-3333-333333333333';

  const token = signAccessToken({
    sub: userId,
    email: 'student@codearena.dev',
    roles: [RoleName.STUDENT],
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('queues a RUN request with 202 Accepted without executing in API', async () => {
    vi.mocked(submissionsRepository.findPublishedProblemById).mockResolvedValue({
      id: problemId,
      currentVersionId: null,
    });
    vi.mocked(submissionsRepository.createSubmission).mockResolvedValue({
      id: submissionId,
      verdict: 'PENDING',
    });

    const res = await request(app)
      .post('/api/v1/submissions/run')
      .set('Authorization', `Bearer ${token}`)
      .send({
        problemId,
        language: Language.PYTHON,
        sourceCode: 'print(42)',
        stdin: '1',
      });

    expect(res.status).toBe(202);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toEqual({ submissionId, status: Verdict.PENDING });
    expect(submissionQueue.add).toHaveBeenCalledOnce();
  });

  it('queues a SUBMIT request with 202 Accepted', async () => {
    vi.mocked(submissionsRepository.findPublishedProblemById).mockResolvedValue({
      id: problemId,
      currentVersionId: null,
    });
    vi.mocked(submissionsRepository.createSubmission).mockResolvedValue({
      id: submissionId,
      verdict: 'PENDING',
    });

    const res = await request(app)
      .post('/api/v1/submissions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        problemId,
        language: Language.CPP,
        sourceCode: 'int main() { return 0; }',
      });

    expect(res.status).toBe(202);
    expect(res.body.data.status).toBe(Verdict.PENDING);
    expect(submissionQueue.add).toHaveBeenCalledOnce();
  });

  it('masks stdout and stderr for hidden test cases in submission results', async () => {
    vi.mocked(submissionsRepository.findById).mockResolvedValue({
      id: submissionId,
      userId,
      problemId,
      mode: 'SUBMIT',
      language: 'PYTHON',
      sourceCode: 'print(1)',
      stdin: null,
      verdict: 'WRONG_ANSWER',
      executionTimeMs: 25,
      memoryKb: 1024,
      compileOutput: null,
      createdAt: new Date(),
    });

    vi.mocked(submissionsRepository.findResultsBySubmissionId).mockResolvedValue([
      {
        id: 'res-1',
        testCaseId: 'tc-sample',
        verdict: 'ACCEPTED',
        executionTimeMs: 12,
        memoryKb: 1024,
        stdout: '0 1',
        stderr: null,
        testCase: { isHidden: false },
      },
      {
        id: 'res-2',
        testCaseId: 'tc-hidden',
        verdict: 'WRONG_ANSWER',
        executionTimeMs: 25,
        memoryKb: 1024,
        stdout: 'secret-output',
        stderr: 'secret-err',
        testCase: { isHidden: true },
      },
    ]);

    const res = await request(app)
      .get(`/api/v1/submissions/${submissionId}/results`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data[0].stdout).toBe('0 1');
    expect(res.body.data[1].isHidden).toBe(true);
    expect(res.body.data[1].stdout).toBeNull();
    expect(res.body.data[1].stderr).toBeNull();
  });

  it('forbids accessing another user submission', async () => {
    vi.mocked(submissionsRepository.findById).mockResolvedValue({
      id: submissionId,
      userId: '99999999-9999-9999-9999-999999999999',
      problemId,
      mode: 'SUBMIT',
      language: 'PYTHON',
      sourceCode: 'print(1)',
      stdin: null,
      verdict: 'ACCEPTED',
      executionTimeMs: 10,
      memoryKb: 1024,
      compileOutput: null,
      createdAt: new Date(),
    });

    const res = await request(app)
      .get(`/api/v1/submissions/${submissionId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});

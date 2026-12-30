import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { RoleName } from '@codearena/shared-types';
import { createApp } from '../../../app.js';
import { signAccessToken } from '../../../shared/crypto.js';
import { assessmentsRepository } from '../../assessments/assessments.repository.js';
import { classroomsRepository } from '../../classrooms/classrooms.repository.js';
import { computeTokenSimilarity } from '../../classrooms/classrooms.service.js';
import { problemsRepository } from '../../problems/problems.repository.js';
import { tracksRepository } from '../tracks.repository.js';

vi.mock('../tracks.repository.js', () => ({
  tracksRepository: {
    listTracks: vi.fn(),
    findBySlug: vi.fn(),
    findSolvedProblemIds: vi.fn(),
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
  },
}));

vi.mock('../../classrooms/classrooms.repository.js', () => ({
  classroomsRepository: {
    listForUser: vi.fn(),
    create: vi.fn(),
    findByJoinCode: vi.fn(),
    findMembership: vi.fn(),
    addMember: vi.fn(),
    findById: vi.fn(),
    createAssignment: vi.fn(),
    getGradebookData: vi.fn(),
    getAssignmentSubmissions: vi.fn(),
  },
}));

vi.mock('../../assessments/assessments.repository.js', () => ({
  assessmentsRepository: {
    findOrgMembership: vi.fn(),
    listForUserOrganizations: vi.fn(),
    findById: vi.fn(),
    createAssessment: vi.fn(),
    countInvites: vi.fn(),
    findInviteByEmail: vi.fn(),
    createInvite: vi.fn(),
    findInviteByTokenHash: vi.fn(),
    findAttempt: vi.fn(),
    startAttempt: vi.fn(),
    calculateAttemptScore: vi.fn(),
    completeAttempt: vi.fn(),
    getReportData: vi.fn(),
    createIntegrityEvent: vi.fn(),
  },
}));

describe('Tracks, Editorials, Plagiarism Similarity & Telemetry', () => {
  const app = createApp();
  const studentId = '11111111-1111-1111-1111-111111111111';
  const teacherId = '22222222-2222-2222-2222-222222222222';
  const classroomId = '33333333-3333-3333-3333-333333333333';
  const problemId = '44444444-4444-4444-4444-444444444444';
  const assessmentId = '55555555-5555-5555-5555-555555555555';

  const studentToken = signAccessToken({
    sub: studentId,
    email: 'student@codearena.dev',
    roles: [RoleName.STUDENT],
  });
  const teacherToken = signAccessToken({
    sub: teacherId,
    email: 'teacher@codearena.dev',
    roles: [RoleName.TEACHER],
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('locks editorial until student solves the problem', async () => {
    vi.mocked(problemsRepository.findEditorialWithSolveStatus).mockResolvedValueOnce({
      editorial: 'Use a hash map.',
      hasSolved: false,
    });

    const lockedRes = await request(app)
      .get(`/api/v1/problems/${problemId}/editorial`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(lockedRes.status).toBe(403);

    vi.mocked(problemsRepository.findEditorialWithSolveStatus).mockResolvedValueOnce({
      editorial: 'Use a hash map.',
      hasSolved: true,
    });

    const unlockedRes = await request(app)
      .get(`/api/v1/problems/${problemId}/editorial`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(unlockedRes.status).toBe(200);
    expect(unlockedRes.body.data.editorial).toBe('Use a hash map.');
  });

  it('computes high token similarity for near-identical submissions', async () => {
    const pct = computeTokenSimilarity(
      'int main() { int a = 1; return a; }',
      'int main() { int a = 1; return a; }',
    );
    expect(pct).toBe(100);

    vi.mocked(classroomsRepository.getAssignmentSubmissions).mockResolvedValue({
      classroom: {
        id: classroomId,
        name: 'CS101',
        description: '',
        joinCode: 'ABCD1234',
        teacherId,
        createdAt: new Date(),
        updatedAt: new Date(),
        members: [{ studentId: 's1' }, { studentId: 's2' }],
      },
      submissions: [
        { userId: 's1', sourceCode: 'int main() { int x = 5; return x; }', user: { name: 'Alice' } },
        { userId: 's2', sourceCode: 'int main() { int x = 5; return x; }', user: { name: 'Bob' } },
      ],
    });

    const res = await request(app)
      .get(`/api/v1/classrooms/${classroomId}/similarity?problemId=${problemId}`)
      .set('Authorization', `Bearer ${teacherToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data[0].similarityPercent).toBe(100);
  });

  it('logs integrity events for an IN_PROGRESS assessment attempt', async () => {
    vi.mocked(assessmentsRepository.findAttempt).mockResolvedValue({
      id: 'att-1',
      assessmentId,
      userId: studentId,
      inviteId: 'inv-1',
      startedAt: new Date(),
      deadlineAt: new Date(Date.now() + 60_000),
      submittedAt: null,
      status: 'IN_PROGRESS',
      totalScore: 0,
      createdAt: new Date(),
    });

    const res = await request(app)
      .post(`/api/v1/assessments/${assessmentId}/events`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ eventType: 'TAB_SWITCH' });

    expect(res.status).toBe(201);
    expect(assessmentsRepository.createIntegrityEvent).toHaveBeenCalledWith(
      'att-1',
      'TAB_SWITCH',
      undefined,
    );
  });

  it('lists study tracks with user solved progress', async () => {
    vi.mocked(tracksRepository.listTracks).mockResolvedValue([
      {
        id: 'tr-1',
        slug: 'dsa-essentials',
        title: 'DSA Essentials',
        description: 'Core problems',
        createdAt: new Date(),
        problems: [
          {
            trackId: 'tr-1',
            problemId,
            orderIndex: 0,
            problem: {
              id: problemId,
              slug: 'two-sum',
              title: 'Two Sum',
              difficulty: 'EASY',
              problemTags: [],
            },
          },
        ],
      },
    ]);
    vi.mocked(tracksRepository.findSolvedProblemIds).mockResolvedValue(new Set([problemId]));

    const res = await request(app)
      .get('/api/v1/tracks')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data[0]).toMatchObject({
      slug: 'dsa-essentials',
      totalProblems: 1,
      solvedProblems: 1,
    });
  });
});

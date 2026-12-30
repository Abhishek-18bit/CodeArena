import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { RoleName } from '@codearena/shared-types';
import { createApp } from '../../../app.js';
import { notificationQueue } from '../../../queues/notification.queue.js';
import { hashToken, signAccessToken } from '../../../shared/crypto.js';
import { assessmentsRepository } from '../assessments.repository.js';

vi.mock('../assessments.repository.js', () => ({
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
  },
}));

vi.mock('../../../queues/notification.queue.js', () => ({
  NOTIFICATION_QUEUE_NAME: 'notification',
  notificationQueue: {
    add: vi.fn(),
  },
}));

describe('Assessments & Recruitment API', () => {
  const app = createApp();
  const recruiterId = '11111111-1111-1111-1111-111111111111';
  const candidateId = '55555555-5555-5555-5555-555555555555';
  const orgId = '66666666-6666-6666-6666-666666666666';
  const assessmentId = '77777777-7777-7777-7777-777777777777';

  const recruiterToken = signAccessToken({
    sub: recruiterId,
    email: 'recruiter@acme.com',
    roles: [RoleName.RECRUITER],
  });

  const candidateToken = signAccessToken({
    sub: candidateId,
    email: 'candidate@example.com',
    roles: [RoleName.STUDENT],
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('prevents cross-organization access when inviting candidates', async () => {
    vi.mocked(assessmentsRepository.findById).mockResolvedValue({
      id: assessmentId,
      organizationId: orgId,
      title: 'Backend Screen',
      description: '',
      durationMinutes: 60,
      maxCandidates: 50,
      startsAt: new Date(),
      endsAt: new Date(Date.now() + 86_400_000),
      createdAt: new Date(),
      updatedAt: new Date(),
      problems: [],
    });
    vi.mocked(assessmentsRepository.findOrgMembership).mockResolvedValue(null);

    const res = await request(app)
      .post(`/api/v1/assessments/${assessmentId}/invite`)
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({ email: 'candidate@example.com' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('stores hashed invite token and prevents duplicate active invites', async () => {
    vi.mocked(assessmentsRepository.findById).mockResolvedValue({
      id: assessmentId,
      organizationId: orgId,
      title: 'Backend Screen',
      description: '',
      durationMinutes: 60,
      maxCandidates: 50,
      startsAt: new Date(),
      endsAt: new Date(Date.now() + 86_400_000),
      createdAt: new Date(),
      updatedAt: new Date(),
      problems: [],
    });
    vi.mocked(assessmentsRepository.findOrgMembership).mockResolvedValue({
      id: 'mem-1',
      organizationId: orgId,
      userId: recruiterId,
      role: 'RECRUITER',
      createdAt: new Date(),
    });
    vi.mocked(assessmentsRepository.countInvites).mockResolvedValue(0);
    vi.mocked(assessmentsRepository.findInviteByEmail).mockResolvedValue(null);
    vi.mocked(assessmentsRepository.createInvite).mockResolvedValue({
      id: 'inv-1',
      assessmentId,
      email: 'candidate@example.com',
      tokenHash: 'hash',
      status: 'PENDING',
      expiresAt: new Date(Date.now() + 86_400_000),
      createdAt: new Date(),
    });

    const res = await request(app)
      .post(`/api/v1/assessments/${assessmentId}/invite`)
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({ email: 'candidate@example.com' });

    expect(res.status).toBe(201);
    const storedInvite = vi.mocked(assessmentsRepository.createInvite).mock.calls[0]?.[0];
    expect(storedInvite?.tokenHash).toBe(hashToken(res.body.data.inviteToken));
    expect(notificationQueue.add).toHaveBeenCalledOnce();
  });

  it('rejects assessment submission after server-enforced deadlineAt', async () => {
    vi.mocked(assessmentsRepository.findById).mockResolvedValue({
      id: assessmentId,
      organizationId: orgId,
      title: 'Backend Screen',
      description: '',
      durationMinutes: 60,
      maxCandidates: 50,
      startsAt: new Date(Date.now() - 7_200_000),
      endsAt: new Date(Date.now() + 7_200_000),
      createdAt: new Date(),
      updatedAt: new Date(),
      problems: [],
    });
    vi.mocked(assessmentsRepository.findAttempt).mockResolvedValue({
      id: 'att-1',
      assessmentId,
      userId: candidateId,
      inviteId: 'inv-1',
      startedAt: new Date(Date.now() - 4_000_000),
      deadlineAt: new Date(Date.now() - 10_000),
      submittedAt: null,
      status: 'IN_PROGRESS',
      totalScore: 0,
      createdAt: new Date(),
    });
    vi.mocked(assessmentsRepository.calculateAttemptScore).mockResolvedValue(100);

    const res = await request(app)
      .post(`/api/v1/assessments/${assessmentId}/submit`)
      .set('Authorization', `Bearer ${candidateToken}`);

    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain('deadline');
    expect(assessmentsRepository.completeAttempt).toHaveBeenCalledWith(
      'att-1',
      'EXPIRED',
      100,
    );
  });

  it('exports candidate performance report as CSV', async () => {
    vi.mocked(assessmentsRepository.findById).mockResolvedValue({
      id: assessmentId,
      organizationId: orgId,
      title: 'Backend Screen',
      description: '',
      durationMinutes: 60,
      maxCandidates: 50,
      startsAt: new Date(),
      endsAt: new Date(Date.now() + 86_400_000),
      createdAt: new Date(),
      updatedAt: new Date(),
      problems: [],
    });
    vi.mocked(assessmentsRepository.findOrgMembership).mockResolvedValue({
      id: 'mem-1',
      organizationId: orgId,
      userId: recruiterId,
      role: 'RECRUITER',
      createdAt: new Date(),
    });
    vi.mocked(assessmentsRepository.getReportData).mockResolvedValue([
      {
        id: 'inv-1',
        assessmentId,
        email: 'candidate@example.com',
        tokenHash: 'hash',
        status: 'ACCEPTED',
        expiresAt: new Date(),
        createdAt: new Date(),
        attempt: {
          id: 'att-1',
          assessmentId,
          userId: candidateId,
          inviteId: 'inv-1',
          startedAt: new Date('2026-01-01T10:00:00.000Z'),
          deadlineAt: new Date('2026-01-01T11:00:00.000Z'),
          submittedAt: new Date('2026-01-01T10:45:00.000Z'),
          status: 'SUBMITTED',
          totalScore: 200,
          createdAt: new Date(),
          user: { name: 'Jane Candidate', email: 'candidate@example.com' },
        },
      },
    ]);

    const res = await request(app)
      .get(`/api/v1/assessments/${assessmentId}/reports?format=csv`)
      .set('Authorization', `Bearer ${recruiterToken}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.text).toContain('candidateEmail,candidateName,status,totalScore');
    expect(res.text).toContain('candidate@example.com,Jane Candidate,SUBMITTED,200');
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { Language, RoleName } from '@codearena/shared-types';
import { AttemptStatus } from '@prisma/client';
import { createApp } from '../../../app.js';
import { notificationQueue } from '../../../queues/notification.queue.js';
import { submissionQueue } from '../../../queues/submission.queue.js';
import { signAccessToken } from '../../../shared/crypto.js';
import { assessmentsRepository } from '../../assessments/assessments.repository.js';
import { organizationsRepository } from '../../organizations/organizations.repository.js';
import { auditRepository } from '../audit.repository.js';

vi.mock('../audit.repository.js', () => ({
  auditRepository: {
    create: vi.fn(),
    list: vi.fn(),
  },
}));

vi.mock('../../organizations/organizations.repository.js', () => ({
  organizationsRepository: {
    findBySlug: vi.fn(),
    findById: vi.fn(),
    findMembership: vi.fn(),
    listForUser: vi.fn(),
    createWithOwner: vi.fn(),
    updateBranding: vi.fn(),
    createApiKey: vi.fn(),
    listWebhooks: vi.fn(),
    createWebhook: vi.fn(),
    getSkillMatrix: vi.fn(),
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
    findAttemptById: vi.fn(),
    startAttempt: vi.fn(),
    calculateAttemptScore: vi.fn(),
    completeAttempt: vi.fn(),
    getReportData: vi.fn(),
    createIntegrityEvent: vi.fn(),
    createCodeSnapshot: vi.fn(),
    listCodeSnapshots: vi.fn(),
    createMcq: vi.fn(),
    listPublicMcqs: vi.fn(),
    findMcqById: vi.fn(),
    findMcqAnswerEvents: vi.fn(),
    incrementAttemptScore: vi.fn(),
  },
}));

vi.mock('../../../queues/submission.queue.js', () => ({
  SUBMISSION_QUEUE_NAME: 'submission',
  submissionQueue: {
    add: vi.fn(),
    getJobCounts: vi.fn(),
  },
}));

vi.mock('../../../queues/notification.queue.js', () => ({
  NOTIFICATION_QUEUE_NAME: 'notification',
  notificationQueue: {
    add: vi.fn(),
    getJobCounts: vi.fn(),
  },
}));

describe('Enterprise Features API', () => {
  const app = createApp();
  const adminId = '11111111-1111-1111-1111-111111111111';
  const studentId = '22222222-2222-2222-2222-222222222222';
  const orgId = '33333333-3333-3333-3333-333333333333';
  const assessmentId = '44444444-4444-4444-4444-444444444444';
  const attemptId = '55555555-5555-5555-5555-555555555555';
  const problemId = '66666666-6666-6666-6666-666666666666';

  const adminToken = signAccessToken({
    sub: adminId,
    email: 'admin@acme.com',
    roles: [RoleName.PLATFORM_ADMIN],
  });

  const recruiterToken = signAccessToken({
    sub: adminId,
    email: 'recruiter@acme.com',
    roles: [RoleName.RECRUITER],
  });

  const studentToken = signAccessToken({
    sub: studentId,
    email: 'student@acme.com',
    roles: [RoleName.STUDENT],
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('enforces RBAC on /api/v1/audit-logs and exports CSV for admins', async () => {
    const forbiddenRes = await request(app)
      .get('/api/v1/audit-logs')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(forbiddenRes.status).toBe(403);

    vi.mocked(auditRepository.list).mockResolvedValue({
      total: 1,
      items: [
        {
          id: 'log-1',
          userId: adminId,
          action: 'organization.api_key_created',
          entityType: 'organization_api_key',
          entityId: 'key-1',
          metadata: { keyPrefix: 'ca_live_123' },
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
          user: { id: adminId, name: 'Admin', email: 'admin@acme.com' },
        },
      ],
    });

    const csvRes = await request(app)
      .get('/api/v1/audit-logs?format=csv')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('organization.api_key_created');
  });

  it('returns system metrics and BullMQ queue counts for admins', async () => {
    vi.mocked(submissionQueue.getJobCounts).mockResolvedValue({
      waiting: 2,
      active: 1,
      completed: 15,
      failed: 0,
      delayed: 0,
    });
    vi.mocked(notificationQueue.getJobCounts).mockResolvedValue({
      waiting: 0,
      active: 0,
      completed: 8,
      failed: 0,
      delayed: 0,
    });

    const res = await request(app)
      .get('/api/v1/metrics')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.uptimeSeconds).toBeTypeOf('number');
    expect(res.body.data.queues.submission.waiting).toBe(2);
    expect(res.body.data.queues.notification.completed).toBe(8);
  });

  it('excludes correctIndex when listing assessment MCQs', async () => {
    vi.mocked(assessmentsRepository.findById).mockResolvedValue({
      id: assessmentId,
      organizationId: orgId,
      title: 'Fullstack Screen',
      description: '',
      durationMinutes: 60,
      maxCandidates: 50,
      startsAt: new Date(),
      endsAt: new Date(Date.now() + 86_400_000),
      createdAt: new Date(),
      updatedAt: new Date(),
      problems: [],
    });

    vi.mocked(assessmentsRepository.listPublicMcqs).mockResolvedValue([
      {
        id: 'mcq-1',
        question: 'What is the time complexity of binary search?',
        options: ['O(n)', 'O(log n)', 'O(1)', 'O(n^2)'],
        points: 10,
        createdAt: new Date(),
      },
    ]);

    const res = await request(app)
      .get(`/api/v1/assessments/${assessmentId}/mcqs`)
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].correctIndex).toBeUndefined();
  });

  it('returns ordered code playback snapshots for org members', async () => {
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
      userId: adminId,
      role: RoleName.RECRUITER,
      createdAt: new Date(),
    });
    vi.mocked(assessmentsRepository.findAttemptById).mockResolvedValue({
      id: attemptId,
      assessmentId,
      inviteId: 'inv-1',
      userId: studentId,
      startedAt: new Date(),
      deadlineAt: new Date(Date.now() + 3600_000),
      submittedAt: null,
      status: AttemptStatus.IN_PROGRESS,
      totalScore: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    vi.mocked(assessmentsRepository.listCodeSnapshots).mockResolvedValue([
      {
        id: 'snap-1',
        attemptId,
        problemId,
        language: Language.TYPESCRIPT,
        sourceCode: 'const x = 1;',
        capturedAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    ]);

    const res = await request(app)
      .get(`/api/v1/assessments/${assessmentId}/attempts/${attemptId}/playback`)
      .set('Authorization', `Bearer ${recruiterToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data[0].sourceCode).toBe('const x = 1;');
  });

  it('stores hashed API key and returns raw API key once', async () => {
    vi.mocked(organizationsRepository.findById).mockResolvedValue({
      id: orgId,
      name: 'Acme Corp',
      slug: 'acme',
      logoUrl: null,
      primaryColor: null,
      ssoDomain: null,
      ssoProvider: null,
      monthlyExecLimit: 1000,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    vi.mocked(organizationsRepository.findMembership).mockResolvedValue({
      id: 'mem-1',
      organizationId: orgId,
      userId: adminId,
      role: RoleName.INSTITUTION_ADMIN,
      createdAt: new Date(),
    });
    vi.mocked(organizationsRepository.createApiKey).mockImplementation(async (data) => ({
      id: 'key-1',
      name: data.name,
      createdAt: new Date(),
    }));

    const res = await request(app)
      .post(`/api/v1/organizations/${orgId}/api-keys`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Greenhouse ATS' });

    expect(res.status).toBe(201);
    expect(res.body.data.apiKey).toMatch(/^ca_live_/);
    const savedCall = vi.mocked(organizationsRepository.createApiKey).mock.calls[0]?.[0];
    expect(savedCall?.keyHash).toBeDefined();
    expect(savedCall?.keyHash).not.toBe(res.body.data.apiKey);
  });

  it('processes bulk candidate invites and skips already-invited emails', async () => {
    vi.mocked(assessmentsRepository.findById).mockResolvedValue({
      id: assessmentId,
      organizationId: orgId,
      title: 'Grad Hire',
      description: '',
      durationMinutes: 60,
      maxCandidates: 100,
      startsAt: new Date(),
      endsAt: new Date(Date.now() + 86_400_000),
      createdAt: new Date(),
      updatedAt: new Date(),
      problems: [],
    });
    vi.mocked(assessmentsRepository.findOrgMembership).mockResolvedValue({
      id: 'mem-1',
      organizationId: orgId,
      userId: adminId,
      role: RoleName.RECRUITER,
      createdAt: new Date(),
    });
    vi.mocked(assessmentsRepository.findInviteByEmail)
      .mockResolvedValueOnce({ id: 'existing', status: 'PENDING' } as never)
      .mockResolvedValueOnce(null);
    vi.mocked(assessmentsRepository.createInvite).mockResolvedValue({ id: 'inv-new' } as never);

    const res = await request(app)
      .post(`/api/v1/assessments/${assessmentId}/invite-bulk`)
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({ emails: ['existing@example.com', 'new@example.com'] });

    expect(res.status).toBe(201);
    expect(res.body.data.invitedCount).toBe(1);
    expect(res.body.data.skippedCount).toBe(1);
    expect(res.body.data.invites[0].email).toBe('new@example.com');
  });
});

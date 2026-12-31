import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { RoleName } from '@codearena/shared-types';
import { createApp } from '../../../app.js';
import { notificationQueue } from '../../../queues/notification.queue.js';
import { signAccessToken } from '../../../shared/crypto.js';
import { contestsRepository } from '../../contests/contests.repository.js';
import { classroomsRepository } from '../classrooms.repository.js';

vi.mock('../classrooms.repository.js', () => ({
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
    findClassroomMemberIds: vi.fn(),
    createAnnouncement: vi.fn(),
  },
}));

vi.mock('../../contests/contests.repository.js', () => ({
  contestsRepository: {
    list: vi.fn(),
    findByIdOrSlug: vi.fn(),
    findRegistration: vi.fn(),
    registerParticipant: vi.fn(),
    getLeaderboard: vi.fn(),
    createContest: vi.fn(),
  },
}));

vi.mock('../../../queues/notification.queue.js', () => ({
  NOTIFICATION_QUEUE_NAME: 'notification',
  notificationQueue: {
    add: vi.fn(),
  },
}));

describe('Teacher Studio: Contests, Announcements & CSV Gradebook', () => {
  const app = createApp();
  const teacherId = '11111111-1111-1111-1111-111111111111';
  const classroomId = '33333333-3333-3333-3333-333333333333';
  const problemId = '22222222-2222-2222-2222-222222222222';

  const teacherToken = signAccessToken({
    sub: teacherId,
    email: 'teacher@codearena.dev',
    roles: [RoleName.TEACHER],
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('allows TEACHER to create a contest', async () => {
    vi.mocked(contestsRepository.createContest).mockResolvedValue({
      id: 'c-1',
      title: 'CS101 Lab Contest',
      slug: 'cs101-lab',
      description: 'Lab',
      startsAt: new Date(),
      endsAt: new Date(Date.now() + 3_600_000),
      penaltyPerWrongMinutes: 10,
      createdAt: new Date(),
      updatedAt: new Date(),
      problems: [],
    });

    const res = await request(app)
      .post('/api/v1/contests')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        title: 'CS101 Lab Contest',
        slug: 'cs101-lab',
        startsAt: new Date().toISOString(),
        endsAt: new Date(Date.now() + 3_600_000).toISOString(),
        problems: [{ problemId }],
      });

    expect(res.status).toBe(201);
    expect(res.body.data.slug).toBe('cs101-lab');
  });

  it('sends classroom announcement notifications to all enrolled students', async () => {
    vi.mocked(classroomsRepository.findClassroomMemberIds).mockResolvedValue({
      id: classroomId,
      name: 'CS101',
      teacherId,
      members: [{ studentId: 's1' }, { studentId: 's2' }],
    });
    vi.mocked(classroomsRepository.createAnnouncement).mockResolvedValue({
      id: 'ann-1',
      classroomId,
      authorId: teacherId,
      title: 'Lab Reminder',
      bodyMarkdown: 'Submit before Friday 5 PM.',
      isPinned: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      author: { name: 'Prof. Ada' },
    });

    const res = await request(app)
      .post(`/api/v1/classrooms/${classroomId}/announce`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        title: 'Lab Reminder',
        body: 'Submit before Friday 5 PM.',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.notifiedCount).toBe(2);
    expect(res.body.data.announcement.title).toBe('Lab Reminder');
    expect(notificationQueue.add).toHaveBeenCalledTimes(2);
  });

  it('exports classroom gradebook as CSV', async () => {
    vi.mocked(classroomsRepository.getGradebookData).mockResolvedValue({
      classroom: {
        id: classroomId,
        name: 'CS101',
        description: '',
        section: 'CSE-A',
        joinCode: 'ABCD1234',
        isJoinLocked: false,
        requiresApproval: false,
        teacherId,
        createdAt: new Date(),
        updatedAt: new Date(),
        members: [
          {
            id: 'm1',
            classroomId,
            studentId: 's1',
            status: 'APPROVED',
            rollNumber: '21CSE001',
            section: 'CSE-A',
            requestedAt: new Date(),
            reviewedAt: new Date(),
            reviewedById: teacherId,
            joinedAt: new Date(),
            student: { id: 's1', name: 'Alice', email: 'alice@codearena.dev' },
          },
        ],
        assignments: [{ problemId, points: 100 }],
      },
      acceptedSubmissions: [{ userId: 's1', problemId }],
    });

    const res = await request(app)
      .get(`/api/v1/classrooms/${classroomId}/gradebook?format=csv`)
      .set('Authorization', `Bearer ${teacherToken}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.text).toContain('"21CSE001","CSE-A","Alice","alice@codearena.dev",1,1,100');
  });
});

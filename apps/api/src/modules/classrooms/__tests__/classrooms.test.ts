import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { ClassroomJoinRequestStatus, RoleName } from '@codearena/shared-types';
import { createApp } from '../../../app.js';
import { prisma } from '../../../config/database.js';
import { blockDuringActiveAssessment } from '../../../middleware/examGuard.js';
import { notificationQueue } from '../../../queues/notification.queue.js';
import { signAccessToken } from '../../../shared/crypto.js';
import { classroomsRepository } from '../classrooms.repository.js';

vi.mock('../classrooms.repository.js', () => ({
  classroomsRepository: {
    listForUser: vi.fn(),
    create: vi.fn(),
    updateClassroom: vi.fn(),
    updateJoinCode: vi.fn(),
    findByJoinCode: vi.fn(),
    findMembership: vi.fn(),
    addMember: vi.fn(),
    reRequestMembership: vi.fn(),
    listMembers: vi.fn(),
    reviewMember: vi.fn(),
    updateMember: vi.fn(),
    removeMember: vi.fn(),
    findById: vi.fn(),
    createAssignment: vi.fn(),
    getGradebookData: vi.fn(),
    findClassroomMemberIds: vi.fn(),
    listAnnouncements: vi.fn(),
    createAnnouncement: vi.fn(),
    updateAnnouncementPin: vi.fn(),
    deleteAnnouncement: vi.fn(),
    listNotes: vi.fn(),
    createNote: vi.fn(),
    updateNote: vi.fn(),
    deleteNote: vi.fn(),
  },
}));

vi.mock('../../../queues/notification.queue.js', () => ({
  NOTIFICATION_QUEUE_NAME: 'notification',
  notificationQueue: {
    add: vi.fn().mockResolvedValue({ id: 'job-1' }),
  },
}));

vi.mock('../../audit/audit.service.js', async (importOriginal) => {
  const mod = await importOriginal<typeof import('../../audit/audit.service.js')>();
  return {
    ...mod,
    recordAuditLog: vi.fn().mockResolvedValue(undefined),
  };
});

describe('Classrooms, Approval Gate, Announcements & Notes', () => {
  const app = createApp();
  const teacherId = '11111111-1111-1111-1111-111111111111';
  const studentId = '22222222-2222-2222-2222-222222222222';
  const classroomId = '33333333-3333-3333-3333-333333333333';
  const noteId = '44444444-4444-4444-4444-444444444444';
  const announcementId = '55555555-5555-5555-5555-555555555555';

  const teacherToken = signAccessToken({
    sub: teacherId,
    email: 'teacher@codearena.dev',
    roles: [RoleName.TEACHER],
  });

  const studentToken = signAccessToken({
    sub: studentId,
    email: 'student@codearena.dev',
    roles: [RoleName.STUDENT],
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  const baseClassroom = {
    id: classroomId,
    name: 'CS101 - DSA',
    description: 'Fall batch',
    section: 'CSE-A',
    joinCode: 'ABCD1234',
    isJoinLocked: false,
    requiresApproval: false,
    teacherId,
    createdAt: new Date(),
    updatedAt: new Date(),
    teacher: { name: 'Prof. Ada' },
    _count: { members: 3, assignments: 1 },
  };

  it('forbids STUDENT from creating a classroom (403 FORBIDDEN)', async () => {
    const res = await request(app)
      .post('/api/v1/classrooms')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ name: 'Unauthorized Class' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('allows TEACHER to create a classroom with joinCode, section, and approval gate', async () => {
    vi.mocked(classroomsRepository.create).mockResolvedValue({
      ...baseClassroom,
      requiresApproval: true,
      _count: { members: 0, assignments: 0 },
    });

    const res = await request(app)
      .post('/api/v1/classrooms')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        name: 'CS101 - DSA',
        description: 'Fall batch',
        section: 'CSE-A',
        requiresApproval: true,
      });

    expect(res.status).toBe(201);
    expect(res.body.data.joinCode).toBe('ABCD1234');
    expect(res.body.data.requiresApproval).toBe(true);
  });

  it('enrolls STUDENT immediately when requiresApproval is false', async () => {
    vi.mocked(classroomsRepository.findByJoinCode).mockResolvedValue(baseClassroom);
    vi.mocked(classroomsRepository.findMembership).mockResolvedValue(null);

    const res = await request(app)
      .post('/api/v1/classrooms/join')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ joinCode: 'abcd1234', rollNumber: '21CSE042', section: 'CSE-A' });

    expect(res.status).toBe(200);
    expect(res.body.data.myMembershipStatus).toBe(ClassroomJoinRequestStatus.APPROVED);
    expect(res.body.data.studentCount).toBe(4);
    expect(classroomsRepository.addMember).toHaveBeenCalledWith(
      classroomId,
      studentId,
      '21CSE042',
      'CSE-A',
      'APPROVED',
    );
  });

  it('creates a PENDING join request and notifies teacher when requiresApproval is true', async () => {
    vi.mocked(classroomsRepository.findByJoinCode).mockResolvedValue({
      ...baseClassroom,
      requiresApproval: true,
    });
    vi.mocked(classroomsRepository.findMembership).mockResolvedValue(null);

    const res = await request(app)
      .post('/api/v1/classrooms/join')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ joinCode: 'ABCD1234', rollNumber: '21CSE045' });

    expect(res.status).toBe(202);
    expect(res.body.data.myMembershipStatus).toBe(ClassroomJoinRequestStatus.PENDING);
    expect(res.body.data.studentCount).toBe(3);
    expect(notificationQueue.add).toHaveBeenCalledWith(
      'classroom-join-request',
      expect.objectContaining({ userId: teacherId, channel: 'IN_APP' }),
    );
  });

  it('blocks STUDENT from reading notes, announcements, and assignments while PENDING', async () => {
    vi.mocked(classroomsRepository.findById).mockResolvedValue({
      ...baseClassroom,
      requiresApproval: true,
      assignments: [
        {
          id: 'a1',
          classroomId,
          problemId: 'p1',
          title: 'Secret Lab',
          points: 100,
          dueAt: null,
          createdAt: new Date(),
          problem: { id: 'p1', title: 'Two Sum', difficulty: 'EASY' },
        },
      ],
    });
    vi.mocked(classroomsRepository.findMembership).mockResolvedValue({
      id: 'm1',
      classroomId,
      studentId,
      status: 'PENDING',
      rollNumber: '21CSE045',
      section: 'CSE-A',
      requestedAt: new Date(),
      reviewedAt: null,
      reviewedById: null,
      joinedAt: new Date(),
    });

    const detail = await request(app)
      .get(`/api/v1/classrooms/${classroomId}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.myMembershipStatus).toBe('PENDING');
    expect(detail.body.data.assignments).toEqual([]);
    expect(detail.body.data.announcements).toEqual([]);
    expect(detail.body.data.notes).toEqual([]);
    expect(detail.body.data.joinCode).toBe('');

    const notesRes = await request(app)
      .get(`/api/v1/classrooms/${classroomId}/notes`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(notesRes.status).toBe(403);

    const annRes = await request(app)
      .get(`/api/v1/classrooms/${classroomId}/announcements`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(annRes.status).toBe(403);
  });

  it('allows TEACHER to approve a pending request and queues IN_APP + EMAIL notifications', async () => {
    vi.mocked(classroomsRepository.findById).mockResolvedValue({
      ...baseClassroom,
      assignments: [],
    });
    vi.mocked(classroomsRepository.findMembership).mockResolvedValue({
      id: 'm1',
      classroomId,
      studentId,
      status: 'PENDING',
      rollNumber: '21CSE045',
      section: 'CSE-A',
      requestedAt: new Date(),
      reviewedAt: null,
      reviewedById: null,
      joinedAt: new Date(),
    });
    vi.mocked(classroomsRepository.reviewMember).mockResolvedValue({
      id: 'm1',
      classroomId,
      studentId,
      status: 'APPROVED',
      rollNumber: '21CSE045',
      section: 'CSE-A',
      requestedAt: new Date(),
      reviewedAt: new Date(),
      reviewedById: teacherId,
      joinedAt: new Date(),
      student: { id: studentId, name: 'Bob', email: 'bob@codearena.dev' },
    });

    const res = await request(app)
      .post(`/api/v1/classrooms/${classroomId}/members/${studentId}/review`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ decision: 'APPROVED' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('APPROVED');
    expect(notificationQueue.add).toHaveBeenCalledTimes(2);
  });

  it('allows TEACHER to manage announcements (pin/delete) and class notes (create/update/delete)', async () => {
    vi.mocked(classroomsRepository.findById).mockResolvedValue({
      ...baseClassroom,
      assignments: [],
    });
    vi.mocked(classroomsRepository.updateAnnouncementPin).mockResolvedValue({
      id: announcementId,
      classroomId,
      authorId: teacherId,
      title: 'Midterm Notice',
      bodyMarkdown: 'Syllabus: Graphs + DP',
      isPinned: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      author: { name: 'Prof. Ada' },
    });
    vi.mocked(classroomsRepository.deleteAnnouncement).mockResolvedValue({ count: 1 });
    vi.mocked(classroomsRepository.createNote).mockResolvedValue({
      id: noteId,
      classroomId,
      authorId: teacherId,
      title: 'BFS Template',
      contentMarkdown: '```cpp\nqueue<int> q;\n```',
      tagIds: ['graphs', 'bfs'],
      createdAt: new Date(),
      updatedAt: new Date(),
      author: { name: 'Prof. Ada' },
    });
    vi.mocked(classroomsRepository.updateNote).mockResolvedValue({
      id: noteId,
      classroomId,
      authorId: teacherId,
      title: 'BFS & DFS Template',
      contentMarkdown: 'Updated notes',
      tagIds: ['graphs'],
      createdAt: new Date(),
      updatedAt: new Date(),
      author: { name: 'Prof. Ada' },
    });
    vi.mocked(classroomsRepository.deleteNote).mockResolvedValue({ count: 1 });

    const pinRes = await request(app)
      .patch(`/api/v1/classrooms/${classroomId}/announcements/${announcementId}/pin`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ isPinned: true });
    expect(pinRes.status).toBe(200);
    expect(pinRes.body.data.isPinned).toBe(true);

    const createNoteRes = await request(app)
      .post(`/api/v1/classrooms/${classroomId}/notes`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        title: 'BFS Template',
        contentMarkdown: '```cpp\nqueue<int> q;\n```',
        tagIds: ['graphs', 'bfs'],
      });
    expect(createNoteRes.status).toBe(201);
    expect(createNoteRes.body.data.title).toBe('BFS Template');

    const studentCreateNote = await request(app)
      .post(`/api/v1/classrooms/${classroomId}/notes`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ title: 'Nope', contentMarkdown: 'Blocked' });
    expect(studentCreateNote.status).toBe(403);

    const updNoteRes = await request(app)
      .patch(`/api/v1/classrooms/${classroomId}/notes/${noteId}`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ title: 'BFS & DFS Template', contentMarkdown: 'Updated notes', tagIds: ['graphs'] });
    expect(updNoteRes.status).toBe(200);

    const delNoteRes = await request(app)
      .delete(`/api/v1/classrooms/${classroomId}/notes/${noteId}`)
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(delNoteRes.status).toBe(200);

    const delAnnRes = await request(app)
      .delete(`/api/v1/classrooms/${classroomId}/announcements/${announcementId}`)
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(delAnnRes.status).toBe(200);
  });

  it('blocks STUDENT from joining when enrollment is locked (403 FORBIDDEN)', async () => {
    vi.mocked(classroomsRepository.findByJoinCode).mockResolvedValue({
      ...baseClassroom,
      isJoinLocked: true,
    });

    const res = await request(app)
      .post('/api/v1/classrooms/join')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ joinCode: 'ABCD1234' });

    expect(res.status).toBe(403);
    expect(classroomsRepository.addMember).not.toHaveBeenCalled();
  });

  it('allows TEACHER to lock enrollment, regenerate join code, and remove a student', async () => {
    vi.mocked(classroomsRepository.findById).mockResolvedValue({
      ...baseClassroom,
      assignments: [],
    });
    vi.mocked(classroomsRepository.updateClassroom).mockResolvedValue({
      ...baseClassroom,
      isJoinLocked: true,
    });
    vi.mocked(classroomsRepository.updateJoinCode).mockResolvedValue({
      ...baseClassroom,
      joinCode: 'FF99EE11',
    });
    vi.mocked(classroomsRepository.removeMember).mockResolvedValue({ count: 1 });

    const lockRes = await request(app)
      .patch(`/api/v1/classrooms/${classroomId}`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ isJoinLocked: true });
    expect(lockRes.status).toBe(200);
    expect(lockRes.body.data.isJoinLocked).toBe(true);

    const regenRes = await request(app)
      .post(`/api/v1/classrooms/${classroomId}/regenerate-code`)
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(regenRes.status).toBe(200);
    expect(regenRes.body.data.joinCode).toBe('FF99EE11');

    const delRes = await request(app)
      .delete(`/api/v1/classrooms/${classroomId}/members/${studentId}`)
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.removed).toBe(true);
  });

  it('locks AI/Discussions when student has an active IN_PROGRESS assessment', async () => {
    const spy = vi
      .spyOn(prisma.assessmentAttempt, 'findFirst')
      .mockResolvedValue({ id: 'att-1' } as never);

    const middleware = blockDuringActiveAssessment('AI assistance');
    const next = vi.fn();

    await middleware({ user: { userId: studentId } } as never, {} as never, next);

    expect(next).toHaveBeenCalledOnce();
    const err = next.mock.calls[0]?.[0] as { statusCode?: number; code?: string; message?: string };
    expect(err.statusCode).toBe(403);
    expect(err.code).toBe('FORBIDDEN');
    expect(err.message).toContain('disabled during an active timed assessment');
    spy.mockRestore();
  });
});

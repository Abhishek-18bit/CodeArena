import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { RoleName } from '@codearena/shared-types';
import { createApp } from '../../../app.js';
import { prisma } from '../../../config/database.js';
import { blockDuringActiveAssessment } from '../../../middleware/examGuard.js';
import { signAccessToken } from '../../../shared/crypto.js';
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
  },
}));

describe('Classrooms, Teacher Role & Student Restrictions', () => {
  const app = createApp();
  const teacherId = '11111111-1111-1111-1111-111111111111';
  const studentId = '22222222-2222-2222-2222-222222222222';
  const classroomId = '33333333-3333-3333-3333-333333333333';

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

  it('forbids STUDENT from creating a classroom (403 FORBIDDEN)', async () => {
    const res = await request(app)
      .post('/api/v1/classrooms')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ name: 'Unauthorized Class' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('allows TEACHER to create a classroom with a joinCode', async () => {
    vi.mocked(classroomsRepository.create).mockResolvedValue({
      id: classroomId,
      name: 'CS101 - DSA',
      description: 'Fall batch',
      joinCode: 'ABCD1234',
      teacherId,
      createdAt: new Date(),
      updatedAt: new Date(),
      teacher: { name: 'Prof. Ada' },
      _count: { members: 0, assignments: 0 },
    });

    const res = await request(app)
      .post('/api/v1/classrooms')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ name: 'CS101 - DSA', description: 'Fall batch' });

    expect(res.status).toBe(201);
    expect(res.body.data.joinCode).toBe('ABCD1234');
  });

  it('allows STUDENT to join a classroom with valid joinCode', async () => {
    vi.mocked(classroomsRepository.findByJoinCode).mockResolvedValue({
      id: classroomId,
      name: 'CS101 - DSA',
      description: 'Fall batch',
      joinCode: 'ABCD1234',
      teacherId,
      createdAt: new Date(),
      updatedAt: new Date(),
      teacher: { name: 'Prof. Ada' },
      _count: { members: 3, assignments: 1 },
    });
    vi.mocked(classroomsRepository.findMembership).mockResolvedValue(null);

    const res = await request(app)
      .post('/api/v1/classrooms/join')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ joinCode: 'abcd1234' });

    expect(res.status).toBe(200);
    expect(res.body.data.studentCount).toBe(4);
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

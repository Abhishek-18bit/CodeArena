import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { RoleName } from '@codearena/shared-types';
import { createApp } from '../../../app.js';
import { notificationQueue } from '../../../queues/notification.queue.js';
import { signAccessToken } from '../../../shared/crypto.js';
import { objectStorageService } from '../../../shared/storage.js';
import { classroomsRepository } from '../classrooms.repository.js';

vi.mock('../../../shared/storage.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../shared/storage.js')>();
  return {
    ...actual,
    objectStorageService: {
      isConfigured: vi.fn().mockReturnValue(true),
      createPresignedPutUrl: vi.fn(),
      createPresignedGetUrl: vi.fn(),
      headObject: vi.fn(),
      deleteObject: vi.fn().mockResolvedValue(undefined),
    },
  };
});

vi.mock('../classrooms.repository.js', () => ({
  classroomsRepository: {
    findById: vi.fn(),
    findMembership: vi.fn(),
    findClassroomMemberIds: vi.fn(),
    findNoteById: vi.fn(),
    findLatestAttachmentVersion: vi.fn(),
    createNoteAttachment: vi.fn(),
    findNoteAttachment: vi.fn(),
    deleteNoteAttachment: vi.fn(),
  },
}));

vi.mock('../../../queues/notification.queue.js', () => ({
  NOTIFICATION_QUEUE_NAME: 'notification',
  notificationQueue: {
    add: vi.fn().mockResolvedValue({ id: 'job-1' }),
  },
}));

describe('Classroom Note S3/R2 Attachments', () => {
  const app = createApp();
  const teacherId = '11111111-1111-1111-1111-111111111111';
  const approvedStudentId = '22222222-2222-2222-2222-222222222222';
  const pendingStudentId = '66666666-6666-6666-6666-666666666666';
  const outsiderStudentId = '77777777-7777-7777-7777-777777777777';
  const classroomId = '33333333-3333-3333-3333-333333333333';
  const otherClassroomId = '88888888-8888-8888-8888-888888888888';
  const noteId = '44444444-4444-4444-4444-444444444444';
  const attachmentId = '55555555-5555-5555-5555-555555555555';

  const teacherToken = signAccessToken({
    sub: teacherId,
    email: 'teacher@gmail.com',
    roles: [RoleName.TEACHER],
  });
  const approvedStudentToken = signAccessToken({
    sub: approvedStudentId,
    email: 'student@gmail.com',
    roles: [RoleName.STUDENT],
  });
  const pendingStudentToken = signAccessToken({
    sub: pendingStudentId,
    email: 'pending@gmail.com',
    roles: [RoleName.STUDENT],
  });
  const outsiderToken = signAccessToken({
    sub: outsiderStudentId,
    email: 'outsider@gmail.com',
    roles: [RoleName.STUDENT],
  });

  const baseClassroom = {
    id: classroomId,
    name: 'CS301 - Algorithms',
    description: 'Spring batch',
    section: 'CSE-A',
    joinCode: 'ALGO2026',
    isJoinLocked: false,
    requiresApproval: true,
    teacherId,
    createdAt: new Date(),
    updatedAt: new Date(),
    teacher: { name: 'Prof. Ada' },
    assignments: [],
    _count: { members: 1, assignments: 0 },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(classroomsRepository.findById).mockResolvedValue(baseClassroom as never);
  });

  it('rejects disallowed MIME types (svg, html, exe) and files over 25 MB', async () => {
    const disallowed = ['image/svg+xml', 'text/html', 'application/x-msdownload'];
    for (const mimeType of disallowed) {
      const res = await request(app)
        .post(`/api/v1/classrooms/${classroomId}/notes/upload-url`)
        .set('Authorization', `Bearer ${teacherToken}`)
        .send({ fileName: 'evil.svg', mimeType, sizeBytes: 1024 });
      expect(res.status).toBe(400);
    }

    const oversized = await request(app)
      .post(`/api/v1/classrooms/${classroomId}/notes/upload-url`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        fileName: 'huge.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 25 * 1024 * 1024 + 1,
      });
    expect(oversized.status).toBe(400);
  });

  it('blocks STUDENT from requesting upload URLs or deleting attachments (403)', async () => {
    const uploadRes = await request(app)
      .post(`/api/v1/classrooms/${classroomId}/notes/upload-url`)
      .set('Authorization', `Bearer ${approvedStudentToken}`)
      .send({ fileName: 'notes.pdf', mimeType: 'application/pdf', sizeBytes: 2048 });
    expect(uploadRes.status).toBe(403);

    const delRes = await request(app)
      .delete(`/api/v1/classrooms/${classroomId}/notes/attachments/${attachmentId}`)
      .set('Authorization', `Bearer ${approvedStudentToken}`);
    expect(delRes.status).toBe(403);
  });

  it('returns pre-signed PUT URL with server-generated classroom-scoped objectKey and never leaks secrets', async () => {
    vi.mocked(objectStorageService.createPresignedPutUrl).mockResolvedValue({
      uploadUrl: 'https://r2.example.com/signed-put?X-Amz-Signature=dummy',
      expiresInSeconds: 300,
      requiredHeaders: { 'Content-Type': 'application/pdf' },
    });

    const res = await request(app)
      .post(`/api/v1/classrooms/${classroomId}/notes/upload-url`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        fileName: '../../lecture 1.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 4096,
      });

    expect(res.status).toBe(200);
    expect(res.body.data.objectKey.startsWith(`classrooms/${classroomId}/`)).toBe(true);
    expect(res.body.data.objectKey).not.toContain('..');
    expect(res.body.data.expiresInSeconds).toBe(300);
    const serialized = JSON.stringify(res.body);
    expect(serialized).not.toContain('S3_SECRET_ACCESS_KEY');
    expect(serialized).not.toContain('S3_ACCESS_KEY_ID');
  });

  it('rejects spoofed objectKey from another classroom on finalize (403)', async () => {
    const res = await request(app)
      .post(`/api/v1/classrooms/${classroomId}/notes/${noteId}/attachments`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        objectKey: `classrooms/${otherClassroomId}/spoofed.pdf`,
        fileName: 'spoofed.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1024,
      });

    expect(res.status).toBe(403);
    expect(objectStorageService.headObject).not.toHaveBeenCalled();
  });

  it('rejects oversized real objects reported by HeadObject and deletes the offending object', async () => {
    const key = `classrooms/${classroomId}/uuid-large.pdf`;
    vi.mocked(classroomsRepository.findNoteById).mockResolvedValue({
      id: noteId,
      classroomId,
      title: 'Week 1 Notes',
    } as never);
    vi.mocked(objectStorageService.headObject).mockResolvedValue({
      contentLength: 30 * 1024 * 1024,
      contentType: 'application/pdf',
    });

    const res = await request(app)
      .post(`/api/v1/classrooms/${classroomId}/notes/${noteId}/attachments`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        objectKey: key,
        fileName: 'large.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1024, // spoofed client size
      });

    expect(res.status).toBe(400);
    expect(objectStorageService.deleteObject).toHaveBeenCalledWith(key);
    expect(classroomsRepository.createNoteAttachment).not.toHaveBeenCalled();
  });

  it('rejects disallowed ContentType reported by HeadObject and deletes the offending object', async () => {
    const key = `classrooms/${classroomId}/uuid-fake.pdf`;
    vi.mocked(classroomsRepository.findNoteById).mockResolvedValue({
      id: noteId,
      classroomId,
      title: 'Week 1 Notes',
    } as never);
    vi.mocked(objectStorageService.headObject).mockResolvedValue({
      contentLength: 2048,
      contentType: 'text/html; charset=utf-8',
    });

    const res = await request(app)
      .post(`/api/v1/classrooms/${classroomId}/notes/${noteId}/attachments`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        objectKey: key,
        fileName: 'fake.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 2048,
      });

    expect(res.status).toBe(400);
    expect(objectStorageService.deleteObject).toHaveBeenCalledWith(key);
    expect(classroomsRepository.createNoteAttachment).not.toHaveBeenCalled();
  });

  it('finalizes verified attachment with incremented version and notifies APPROVED students only', async () => {
    const key = `classrooms/${classroomId}/uuid-slides.pdf`;
    vi.mocked(classroomsRepository.findNoteById).mockResolvedValue({
      id: noteId,
      classroomId,
      title: 'Dynamic Programming',
    } as never);
    vi.mocked(objectStorageService.headObject).mockResolvedValue({
      contentLength: 8192,
      contentType: 'application/pdf',
    });
    vi.mocked(classroomsRepository.findLatestAttachmentVersion).mockResolvedValue({
      version: 1,
    } as never);
    vi.mocked(classroomsRepository.createNoteAttachment).mockResolvedValue({
      id: attachmentId,
      noteId,
      classroomId,
      uploaderId: teacherId,
      fileName: 'slides.pdf',
      objectKey: key,
      mimeType: 'application/pdf',
      sizeBytes: 8192,
      sha256Hash: 'a'.repeat(64),
      version: 2,
      createdAt: new Date(),
    } as never);
    vi.mocked(classroomsRepository.findClassroomMemberIds).mockResolvedValue({
      id: classroomId,
      name: 'CS301 - Algorithms',
      teacherId,
      members: [{ studentId: approvedStudentId }],
    } as never);

    const res = await request(app)
      .post(`/api/v1/classrooms/${classroomId}/notes/${noteId}/attachments`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        objectKey: key,
        fileName: 'slides.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 8192,
        sha256Hash: 'a'.repeat(64),
      });

    expect(res.status).toBe(201);
    expect(res.body.data.version).toBe(2);
    expect(res.body.data.sizeBytes).toBe(8192);
    expect(notificationQueue.add).toHaveBeenCalledTimes(1);
    expect(notificationQueue.add).toHaveBeenCalledWith(
      'classroom-note-attachment',
      expect.objectContaining({ userId: approvedStudentId, channel: 'IN_APP' }),
    );
  });

  it('blocks PENDING and non-member students from download URL (403) and allows APPROVED students (200)', async () => {
    vi.mocked(classroomsRepository.findMembership).mockImplementation(async (_cid, uid) => {
      if (uid === approvedStudentId) return { status: 'APPROVED' } as never;
      if (uid === pendingStudentId) return { status: 'PENDING' } as never;
      return null;
    });
    vi.mocked(classroomsRepository.findNoteAttachment).mockResolvedValue({
      id: attachmentId,
      noteId,
      classroomId,
      uploaderId: teacherId,
      fileName: 'slides.pdf',
      objectKey: `classrooms/${classroomId}/uuid-slides.pdf`,
      mimeType: 'application/pdf',
      sizeBytes: 8192,
      sha256Hash: null,
      version: 1,
      createdAt: new Date(),
    } as never);
    vi.mocked(objectStorageService.createPresignedGetUrl).mockResolvedValue({
      downloadUrl: 'https://r2.example.com/signed-get?X-Amz-Signature=dummy',
      expiresInSeconds: 300,
    });

    const pendingRes = await request(app)
      .get(`/api/v1/classrooms/${classroomId}/notes/attachments/${attachmentId}/download`)
      .set('Authorization', `Bearer ${pendingStudentToken}`);
    expect(pendingRes.status).toBe(403);

    const outsiderRes = await request(app)
      .get(`/api/v1/classrooms/${classroomId}/notes/attachments/${attachmentId}/download`)
      .set('Authorization', `Bearer ${outsiderToken}`);
    expect(outsiderRes.status).toBe(403);

    const approvedRes = await request(app)
      .get(`/api/v1/classrooms/${classroomId}/notes/attachments/${attachmentId}/download`)
      .set('Authorization', `Bearer ${approvedStudentToken}`);
    expect(approvedRes.status).toBe(200);
    expect(approvedRes.body.data.downloadUrl).toContain('signed-get');
    expect(approvedRes.body.data.expiresInSeconds).toBe(300);
  });

  it('allows TEACHER to delete an attachment and removes object from storage', async () => {
    const key = `classrooms/${classroomId}/uuid-slides.pdf`;
    vi.mocked(classroomsRepository.findNoteAttachment).mockResolvedValue({
      id: attachmentId,
      classroomId,
      objectKey: key,
    } as never);
    vi.mocked(classroomsRepository.deleteNoteAttachment).mockResolvedValue({ count: 1 } as never);

    const res = await request(app)
      .delete(`/api/v1/classrooms/${classroomId}/notes/attachments/${attachmentId}`)
      .set('Authorization', `Bearer ${teacherToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.deleted).toBe(true);
    expect(objectStorageService.deleteObject).toHaveBeenCalledWith(key);
  });
});

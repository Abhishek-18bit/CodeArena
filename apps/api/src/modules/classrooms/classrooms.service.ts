import { randomBytes } from 'node:crypto';
import {
  ClassroomJoinRequestStatus,
  RoleName,
  type ClassroomAnnouncement,
  type ClassroomAssignmentItem,
  type ClassroomDetail,
  type ClassroomGradebookRow,
  type ClassroomNote,
  type ClassroomRosterMember,
  type ClassroomSummary,
  type Difficulty,
  type NoteAttachment,
  type NoteAttachmentDownloadResponse,
  type NoteUploadUrlResponse,
  type PlagiarismMatch,
} from '@codearena/shared-types';
import {
  ALLOWED_NOTE_MIME_TYPES,
  MAX_NOTE_ATTACHMENT_BYTES,
} from '@codearena/validation';
import { notificationQueue } from '../../queues/notification.queue.js';
import { AppError } from '../../shared/errors.js';
import {
  buildNoteObjectKey,
  objectStorageService,
  sanitizeFileName,
} from '../../shared/storage.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { classroomsRepository } from './classrooms.repository.js';
import type {
  ClassroomAnnouncementInput,
  CreateAssignmentInput,
  CreateClassroomInput,
  CreateClassroomNoteInput,
  FinalizeNoteAttachmentInput,
  JoinClassroomInput,
  RequestNoteUploadUrlInput,
  UpdateClassroomInput,
  UpdateClassroomMemberInput,
  UpdateClassroomNoteInput,
} from './classrooms.schema.js';

function tokenizeCode(sourceCode: string): Set<string> {
  const cleaned = sourceCode.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const tokens = cleaned.match(/[A-Za-z_][A-Za-z0-9_]*|\d+|[^\s]/g) ?? [];
  return new Set(tokens);
}

export function computeTokenSimilarity(codeA: string, codeB: string): number {
  const setA = tokenizeCode(codeA);
  const setB = tokenizeCode(codeB);
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : Math.round((intersection / union) * 100);
}

function generateJoinCode(): string {
  return randomBytes(4).toString('hex').toUpperCase();
}

function canManageClassroom(
  classroom: { teacherId: string },
  userId: string,
  roles: RoleName[] = [],
): boolean {
  return classroom.teacherId === userId || roles.includes(RoleName.PLATFORM_ADMIN);
}

function formatSummary(
  c: {
    id: string;
    name: string;
    description: string;
    section?: string;
    joinCode: string;
    isJoinLocked?: boolean;
    requiresApproval?: boolean;
    teacherId: string;
    teacher: { name: string };
    _count: { members: number; assignments: number };
    members?: Array<{ status: string }>;
  },
  viewerId?: string,
): ClassroomSummary {
  let myMembershipStatus: ClassroomJoinRequestStatus | 'OWNER' | undefined;
  if (viewerId) {
    if (c.teacherId === viewerId) myMembershipStatus = 'OWNER';
    else if (c.members && c.members[0]) {
      myMembershipStatus = c.members[0].status as ClassroomJoinRequestStatus;
    }
  }
  return {
    id: c.id,
    name: c.name,
    description: c.description,
    section: c.section ?? '',
    joinCode: c.joinCode,
    isJoinLocked: c.isJoinLocked ?? false,
    requiresApproval: c.requiresApproval ?? false,
    teacherId: c.teacherId,
    teacherName: c.teacher.name,
    studentCount: c._count.members,
    assignmentCount: c._count.assignments,
    ...(myMembershipStatus ? { myMembershipStatus } : {}),
  };
}

function formatRosterMember(m: {
  studentId: string;
  status?: string;
  rollNumber: string;
  section: string;
  requestedAt?: Date;
  reviewedAt?: Date | null;
  reviewedById?: string | null;
  joinedAt: Date;
  student: { id: string; name: string; email: string };
}): ClassroomRosterMember {
  return {
    studentId: m.student.id,
    studentName: m.student.name,
    studentEmail: m.student.email,
    status: (m.status ?? ClassroomJoinRequestStatus.APPROVED) as ClassroomJoinRequestStatus,
    rollNumber: m.rollNumber,
    section: m.section,
    requestedAt: (m.requestedAt ?? m.joinedAt).toISOString(),
    reviewedAt: m.reviewedAt ? m.reviewedAt.toISOString() : null,
    reviewedById: m.reviewedById ?? null,
    joinedAt: m.joinedAt.toISOString(),
  };
}

function formatAnnouncement(a: {
  id: string;
  classroomId: string;
  authorId: string;
  author: { name: string };
  title: string;
  bodyMarkdown: string;
  isPinned: boolean;
  createdAt: Date;
  updatedAt: Date;
}): ClassroomAnnouncement {
  return {
    id: a.id,
    classroomId: a.classroomId,
    authorId: a.authorId,
    authorName: a.author.name,
    title: a.title,
    bodyMarkdown: a.bodyMarkdown,
    isPinned: a.isPinned,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  };
}

function formatAttachment(att: {
  id: string;
  noteId: string;
  classroomId: string;
  uploaderId: string;
  fileName: string;
  objectKey: string;
  mimeType: string;
  sizeBytes: number;
  sha256Hash: string | null;
  version: number;
  createdAt: Date;
}): NoteAttachment {
  return {
    id: att.id,
    noteId: att.noteId,
    classroomId: att.classroomId,
    uploaderId: att.uploaderId,
    fileName: att.fileName,
    objectKey: att.objectKey,
    mimeType: att.mimeType,
    sizeBytes: att.sizeBytes,
    sha256Hash: att.sha256Hash,
    version: att.version,
    createdAt: att.createdAt.toISOString(),
  };
}

function formatNote(n: {
  id: string;
  classroomId: string;
  authorId: string;
  author: { name: string };
  title: string;
  contentMarkdown: string;
  tagIds: string[];
  attachments?: Array<{
    id: string;
    noteId: string;
    classroomId: string;
    uploaderId: string;
    fileName: string;
    objectKey: string;
    mimeType: string;
    sizeBytes: number;
    sha256Hash: string | null;
    version: number;
    createdAt: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}): ClassroomNote {
  return {
    id: n.id,
    classroomId: n.classroomId,
    authorId: n.authorId,
    authorName: n.author.name,
    title: n.title,
    contentMarkdown: n.contentMarkdown,
    tagIds: n.tagIds,
    attachments: (n.attachments ?? []).map(formatAttachment),
    createdAt: n.createdAt.toISOString(),
    updatedAt: n.updatedAt.toISOString(),
  };
}

function escapeCsv(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

async function assertApprovedOrManager(
  classroomId: string,
  userId: string,
  roles: RoleName[] = [],
) {
  const classroom = await classroomsRepository.findById(classroomId);
  if (!classroom) {
    throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
  }
  const manager = canManageClassroom(classroom, userId, roles);
  if (!manager) {
    const membership = await classroomsRepository.findMembership(classroom.id, userId);
    if (!membership || membership.status !== ClassroomJoinRequestStatus.APPROVED) {
      throw new AppError(403, 'FORBIDDEN', 'Approved classroom membership required');
    }
  }
  return { classroom, manager };
}

export const classroomsService = {
  async listMine(userId: string): Promise<ClassroomSummary[]> {
    const rows = await classroomsRepository.listForUser(userId);
    return rows.map((r) => formatSummary(r, userId));
  },

  async create(teacherId: string, input: CreateClassroomInput): Promise<ClassroomSummary> {
    const created = await classroomsRepository.create(teacherId, generateJoinCode(), input);
    return formatSummary(created, teacherId);
  },

  async update(
    classroomId: string,
    actorId: string,
    input: UpdateClassroomInput,
    roles: RoleName[] = [],
  ): Promise<ClassroomSummary> {
    const existing = await classroomsRepository.findById(classroomId);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }
    if (!canManageClassroom(existing, actorId, roles)) {
      throw new AppError(403, 'FORBIDDEN', 'Only the classroom teacher can update settings');
    }
    const updated = await classroomsRepository.updateClassroom(classroomId, input);
    return formatSummary(updated, actorId);
  },

  async regenerateJoinCode(
    classroomId: string,
    actorId: string,
    roles: RoleName[] = [],
  ): Promise<ClassroomSummary> {
    const existing = await classroomsRepository.findById(classroomId);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }
    if (!canManageClassroom(existing, actorId, roles)) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Only the classroom teacher can regenerate the join code',
      );
    }

    let nextCode = generateJoinCode();
    if (nextCode === existing.joinCode) {
      nextCode = generateJoinCode();
    }
    const updated = await classroomsRepository.updateJoinCode(classroomId, nextCode);
    return formatSummary(updated, actorId);
  },

  async join(studentId: string, input: JoinClassroomInput): Promise<ClassroomSummary> {
    const classroom = await classroomsRepository.findByJoinCode(input.joinCode);
    if (!classroom) {
      throw new AppError(404, 'NOT_FOUND', 'Invalid classroom join code');
    }
    if (classroom.teacherId === studentId) {
      throw new AppError(400, 'VALIDATION_ERROR', 'You are the teacher of this classroom');
    }
    if (classroom.isJoinLocked) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Enrollment for this classroom is currently locked by the teacher',
      );
    }

    const existing = await classroomsRepository.findMembership(classroom.id, studentId);
    const targetStatus = classroom.requiresApproval
      ? ClassroomJoinRequestStatus.PENDING
      : ClassroomJoinRequestStatus.APPROVED;

    if (existing) {
      if (existing.status === ClassroomJoinRequestStatus.APPROVED) {
        throw new AppError(409, 'CONFLICT', 'You are already enrolled in this classroom');
      }
      if (existing.status === ClassroomJoinRequestStatus.PENDING) {
        throw new AppError(409, 'CONFLICT', 'Your join request is already pending approval');
      }
      await classroomsRepository.reRequestMembership(
        classroom.id,
        studentId,
        input.rollNumber ?? '',
        input.section ?? '',
        targetStatus,
      );
    } else {
      await classroomsRepository.addMember(
        classroom.id,
        studentId,
        input.rollNumber ?? '',
        input.section ?? '',
        targetStatus,
      );
    }

    if (targetStatus === ClassroomJoinRequestStatus.PENDING) {
      await notificationQueue.add('classroom-join-request', {
        userId: classroom.teacherId,
        channel: 'IN_APP',
        type: 'CLASSROOM_JOIN_REQUEST',
        title: `[${classroom.name}] New join request`,
        body: 'A student requested to join your classroom and is waiting for approval.',
        metadata: { classroomId: classroom.id, studentId },
      });
    }

    return {
      ...formatSummary({
        ...classroom,
        _count: {
          members:
            classroom._count.members +
            (targetStatus === ClassroomJoinRequestStatus.APPROVED ? 1 : 0),
          assignments: classroom._count.assignments,
        },
      }),
      myMembershipStatus: targetStatus,
    };
  },

  async getById(
    classroomId: string,
    userId: string,
    roles: RoleName[] = [],
  ): Promise<ClassroomDetail> {
    const classroom = await classroomsRepository.findById(classroomId);
    if (!classroom) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }

    const manager = canManageClassroom(classroom, userId, roles);
    let myMembershipStatus: ClassroomJoinRequestStatus | 'OWNER' = 'OWNER';

    if (!manager) {
      const membership = await classroomsRepository.findMembership(classroom.id, userId);
      if (!membership) {
        throw new AppError(403, 'FORBIDDEN', 'You do not have access to this classroom');
      }
      myMembershipStatus = membership.status as ClassroomJoinRequestStatus;
      if (
        myMembershipStatus === ClassroomJoinRequestStatus.REJECTED ||
        myMembershipStatus === ClassroomJoinRequestStatus.REMOVED
      ) {
        throw new AppError(403, 'FORBIDDEN', 'You do not have access to this classroom');
      }
      if (myMembershipStatus === ClassroomJoinRequestStatus.PENDING) {
        return {
          ...formatSummary(classroom),
          joinCode: '',
          myMembershipStatus,
          assignments: [],
          announcements: [],
          notes: [],
        };
      }
    }

    const [rosterRows, pendingRows, announcementRows, noteRows] = await Promise.all([
      manager ? classroomsRepository.listMembers(classroom.id, 'APPROVED') : Promise.resolve([]),
      manager ? classroomsRepository.listMembers(classroom.id, 'PENDING') : Promise.resolve([]),
      classroomsRepository.listAnnouncements(classroom.id),
      classroomsRepository.listNotes(classroom.id),
    ]);

    return {
      ...formatSummary(classroom),
      myMembershipStatus,
      ...(manager ? { pendingCount: pendingRows.length } : {}),
      assignments: classroom.assignments.map((a) => ({
        id: a.id,
        problemId: a.problem.id,
        problemTitle: a.problem.title,
        difficulty: a.problem.difficulty as Difficulty,
        title: a.title,
        points: a.points,
        dueAt: a.dueAt ? a.dueAt.toISOString() : null,
      })),
      announcements: announcementRows.map(formatAnnouncement),
      notes: noteRows.map(formatNote),
      ...(manager
        ? {
            roster: rosterRows.map(formatRosterMember),
            pendingRequests: pendingRows.map(formatRosterMember),
          }
        : {}),
    };
  },

  async listMembers(
    classroomId: string,
    actorId: string,
    roles: RoleName[] = [],
    status?: ClassroomJoinRequestStatus,
  ): Promise<ClassroomRosterMember[]> {
    const classroom = await classroomsRepository.findById(classroomId);
    if (!classroom) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }
    if (!canManageClassroom(classroom, actorId, roles)) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Only the classroom teacher can view the student roster',
      );
    }
    const members = await classroomsRepository.listMembers(classroomId, status);
    return members.map(formatRosterMember);
  },

  async reviewMember(
    classroomId: string,
    studentId: string,
    actorId: string,
    decision: 'APPROVED' | 'REJECTED' | 'REMOVED',
    roles: RoleName[] = [],
  ): Promise<ClassroomRosterMember> {
    const classroom = await classroomsRepository.findById(classroomId);
    if (!classroom) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }
    if (!canManageClassroom(classroom, actorId, roles)) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Only the classroom teacher can review membership requests',
      );
    }
    const existing = await classroomsRepository.findMembership(classroomId, studentId);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Student membership record not found');
    }

    const updated = await classroomsRepository.reviewMember(
      classroomId,
      studentId,
      decision as ClassroomJoinRequestStatus,
      actorId,
    );

    const statusLabel =
      decision === 'APPROVED' ? 'approved' : decision === 'REJECTED' ? 'rejected' : 'removed';

    await Promise.all([
      notificationQueue.add('classroom-membership-inapp', {
        userId: studentId,
        channel: 'IN_APP',
        type: `CLASSROOM_JOIN_${decision}`,
        title: `[${classroom.name}] Membership ${statusLabel}`,
        body:
          decision === 'APPROVED'
            ? `Your request to join ${classroom.name} has been approved.`
            : decision === 'REJECTED'
              ? `Your request to join ${classroom.name} was rejected by the teacher.`
              : `You have been removed from ${classroom.name}.`,
        metadata: { classroomId: classroom.id, status: decision },
      }),
      notificationQueue.add('classroom-membership-email', {
        userId: studentId,
        channel: 'EMAIL',
        type: `CLASSROOM_JOIN_${decision}`,
        title: `[CodeArena] ${classroom.name} — Membership ${statusLabel}`,
        body:
          decision === 'APPROVED'
            ? `You now have access to assignments, announcements, and class notes in ${classroom.name}.`
            : `Your membership status in ${classroom.name} is now ${decision}.`,
        metadata: { classroomId: classroom.id, status: decision },
      }),
      recordAuditLog({
        actorId,
        action: `CLASSROOM_MEMBER_${decision}`,
        entityType: 'ClassroomMember',
        entityId: updated.id,
        metadata: { classroomId, studentId, decision },
      }),
    ]);

    return formatRosterMember(updated);
  },

  async updateMember(
    classroomId: string,
    studentId: string,
    actorId: string,
    input: UpdateClassroomMemberInput,
    roles: RoleName[] = [],
  ): Promise<ClassroomRosterMember> {
    const classroom = await classroomsRepository.findById(classroomId);
    if (!classroom) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }
    if (!canManageClassroom(classroom, actorId, roles)) {
      throw new AppError(403, 'FORBIDDEN', 'Only the classroom teacher can update roster details');
    }
    const existing = await classroomsRepository.findMembership(classroomId, studentId);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Student is not enrolled in this classroom');
    }
    const updated = await classroomsRepository.updateMember(classroomId, studentId, input);
    return formatRosterMember(updated);
  },

  async removeMember(
    classroomId: string,
    studentId: string,
    actorId: string,
    roles: RoleName[] = [],
  ) {
    const classroom = await classroomsRepository.findById(classroomId);
    if (!classroom) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }
    if (!canManageClassroom(classroom, actorId, roles)) {
      throw new AppError(403, 'FORBIDDEN', 'Only the classroom teacher can remove students');
    }
    const result = await classroomsRepository.removeMember(classroomId, studentId, actorId);
    if (result.count === 0) {
      throw new AppError(404, 'NOT_FOUND', 'Student is not enrolled in this classroom');
    }

    await Promise.all([
      notificationQueue.add('classroom-membership-removed', {
        userId: studentId,
        channel: 'IN_APP',
        type: 'CLASSROOM_MEMBER_REMOVED',
        title: `[${classroom.name}] Removed from classroom`,
        body: `You have been removed from ${classroom.name}.`,
        metadata: { classroomId: classroom.id },
      }),
      recordAuditLog({
        actorId,
        action: 'CLASSROOM_MEMBER_REMOVED',
        entityType: 'ClassroomMember',
        entityId: `${classroomId}:${studentId}`,
        metadata: { classroomId, studentId },
      }),
    ]);

    return { removed: true };
  },

  async createAssignment(
    classroomId: string,
    actorId: string,
    input: CreateAssignmentInput,
    roles: RoleName[] = [],
  ): Promise<ClassroomAssignmentItem> {
    const classroom = await classroomsRepository.findById(classroomId);
    if (!classroom) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }
    if (!canManageClassroom(classroom, actorId, roles)) {
      throw new AppError(403, 'FORBIDDEN', 'Only the classroom teacher can add assignments');
    }

    const created = await classroomsRepository.createAssignment(classroomId, input);
    return {
      id: created.id,
      problemId: created.problem.id,
      problemTitle: created.problem.title,
      difficulty: created.problem.difficulty as Difficulty,
      title: created.title,
      points: created.points,
      dueAt: created.dueAt ? created.dueAt.toISOString() : null,
    };
  },

  async gradebook(
    classroomId: string,
    actorId: string,
    roles: RoleName[] = [],
  ): Promise<ClassroomGradebookRow[]> {
    const data = await classroomsRepository.getGradebookData(classroomId);
    if (!data) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }
    if (!canManageClassroom(data.classroom, actorId, roles)) {
      throw new AppError(403, 'FORBIDDEN', 'Only the classroom teacher can view the gradebook');
    }

    const solvedByUser = new Map<string, Set<string>>();
    for (const sub of data.acceptedSubmissions) {
      const set = solvedByUser.get(sub.userId) ?? new Set<string>();
      set.add(sub.problemId);
      solvedByUser.set(sub.userId, set);
    }

    return data.classroom.members.map((member) => {
      const solvedSet = solvedByUser.get(member.studentId) ?? new Set<string>();
      let solvedAssignments = 0;
      let totalPoints = 0;

      for (const assignment of data.classroom.assignments) {
        if (solvedSet.has(assignment.problemId)) {
          solvedAssignments += 1;
          totalPoints += assignment.points;
        }
      }

      return {
        studentId: member.student.id,
        studentName: member.student.name,
        studentEmail: member.student.email,
        rollNumber: member.rollNumber ?? '',
        section: member.section ?? '',
        solvedAssignments,
        totalAssignments: data.classroom.assignments.length,
        totalPoints,
      };
    });
  },

  async similarity(
    classroomId: string,
    actorId: string,
    problemId: string,
    roles: RoleName[] = [],
  ): Promise<PlagiarismMatch[]> {
    const data = await classroomsRepository.getAssignmentSubmissions(classroomId, problemId);
    if (!data) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }
    if (!canManageClassroom(data.classroom, actorId, roles)) {
      throw new AppError(403, 'FORBIDDEN', 'Only the classroom teacher can check similarity');
    }

    const matches: PlagiarismMatch[] = [];
    const subs = data.submissions;

    for (let i = 0; i < subs.length; i += 1) {
      for (let j = i + 1; j < subs.length; j += 1) {
        const a = subs[i]!;
        const b = subs[j]!;
        const pct = computeTokenSimilarity(a.sourceCode, b.sourceCode);
        if (pct >= 70) {
          matches.push({
            studentAId: a.userId,
            studentAName: a.user.name,
            studentBId: b.userId,
            studentBName: b.user.name,
            similarityPercent: pct,
            sourceCodeA: a.sourceCode,
            sourceCodeB: b.sourceCode,
          });
        }
      }
    }

    return matches.sort((a, b) => b.similarityPercent - a.similarityPercent);
  },

  gradebookToCsv(rows: ClassroomGradebookRow[]): string {
    const header =
      'rollNumber,section,studentName,studentEmail,solvedAssignments,totalAssignments,totalPoints';
    const lines = rows.map((r) =>
      [
        escapeCsv(r.rollNumber),
        escapeCsv(r.section),
        escapeCsv(r.studentName),
        escapeCsv(r.studentEmail),
        r.solvedAssignments,
        r.totalAssignments,
        r.totalPoints,
      ].join(','),
    );
    return [header, ...lines].join('\n');
  },

  async listAnnouncements(
    classroomId: string,
    userId: string,
    roles: RoleName[] = [],
  ): Promise<ClassroomAnnouncement[]> {
    await assertApprovedOrManager(classroomId, userId, roles);
    const rows = await classroomsRepository.listAnnouncements(classroomId);
    return rows.map(formatAnnouncement);
  },

  async announce(
    classroomId: string,
    actorId: string,
    input: ClassroomAnnouncementInput,
    roles: RoleName[] = [],
  ) {
    const classroom = await classroomsRepository.findClassroomMemberIds(classroomId);
    if (!classroom) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }
    if (!canManageClassroom(classroom, actorId, roles)) {
      throw new AppError(403, 'FORBIDDEN', 'Only the classroom teacher can post announcements');
    }

    const bodyText = (input.bodyMarkdown ?? input.body ?? '').trim();
    const created = await classroomsRepository.createAnnouncement(
      classroomId,
      actorId,
      input.title,
      bodyText,
      Boolean(input.isPinned),
    );

    await Promise.all(
      classroom.members.map((member) =>
        notificationQueue.add('classroom-announcement', {
          userId: member.studentId,
          channel: 'IN_APP',
          type: 'CLASSROOM_ANNOUNCEMENT',
          title: `[${classroom.name}] ${input.title}`,
          body: bodyText,
          metadata: { classroomId: classroom.id, announcementId: created.id },
        }),
      ),
    );

    return {
      announcement: formatAnnouncement(created),
      notifiedCount: classroom.members.length,
    };
  },

  async pinAnnouncement(
    classroomId: string,
    announcementId: string,
    actorId: string,
    isPinned: boolean,
    roles: RoleName[] = [],
  ): Promise<ClassroomAnnouncement> {
    const classroom = await classroomsRepository.findById(classroomId);
    if (!classroom) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }
    if (!canManageClassroom(classroom, actorId, roles)) {
      throw new AppError(403, 'FORBIDDEN', 'Only the classroom teacher can pin announcements');
    }
    const updated = await classroomsRepository.updateAnnouncementPin(
      classroomId,
      announcementId,
      isPinned,
    );
    if (!updated) {
      throw new AppError(404, 'NOT_FOUND', 'Announcement not found');
    }
    return formatAnnouncement(updated);
  },

  async deleteAnnouncement(
    classroomId: string,
    announcementId: string,
    actorId: string,
    roles: RoleName[] = [],
  ) {
    const classroom = await classroomsRepository.findById(classroomId);
    if (!classroom) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }
    if (!canManageClassroom(classroom, actorId, roles)) {
      throw new AppError(403, 'FORBIDDEN', 'Only the classroom teacher can delete announcements');
    }
    const result = await classroomsRepository.deleteAnnouncement(classroomId, announcementId);
    if (result.count === 0) {
      throw new AppError(404, 'NOT_FOUND', 'Announcement not found');
    }
    return { deleted: true };
  },

  async listNotes(
    classroomId: string,
    userId: string,
    roles: RoleName[] = [],
  ): Promise<ClassroomNote[]> {
    await assertApprovedOrManager(classroomId, userId, roles);
    const rows = await classroomsRepository.listNotes(classroomId);
    return rows.map(formatNote);
  },

  async createNote(
    classroomId: string,
    actorId: string,
    input: CreateClassroomNoteInput,
    roles: RoleName[] = [],
  ): Promise<ClassroomNote> {
    const classroom = await classroomsRepository.findById(classroomId);
    if (!classroom) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }
    if (!canManageClassroom(classroom, actorId, roles)) {
      throw new AppError(403, 'FORBIDDEN', 'Only the classroom teacher can create class notes');
    }
    const created = await classroomsRepository.createNote(classroomId, actorId, input);
    return formatNote(created);
  },

  async updateNote(
    classroomId: string,
    noteId: string,
    actorId: string,
    input: UpdateClassroomNoteInput,
    roles: RoleName[] = [],
  ): Promise<ClassroomNote> {
    const classroom = await classroomsRepository.findById(classroomId);
    if (!classroom) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }
    if (!canManageClassroom(classroom, actorId, roles)) {
      throw new AppError(403, 'FORBIDDEN', 'Only the classroom teacher can edit class notes');
    }
    const updated = await classroomsRepository.updateNote(classroomId, noteId, input);
    if (!updated) {
      throw new AppError(404, 'NOT_FOUND', 'Note not found');
    }
    return formatNote(updated);
  },

  async deleteNote(
    classroomId: string,
    noteId: string,
    actorId: string,
    roles: RoleName[] = [],
  ) {
    const classroom = await classroomsRepository.findById(classroomId);
    if (!classroom) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }
    if (!canManageClassroom(classroom, actorId, roles)) {
      throw new AppError(403, 'FORBIDDEN', 'Only the classroom teacher can delete class notes');
    }
    const result = await classroomsRepository.deleteNote(classroomId, noteId);
    if (result.count === 0) {
      throw new AppError(404, 'NOT_FOUND', 'Note not found');
    }
    return { deleted: true };
  },

  async requestNoteUploadUrl(
    classroomId: string,
    actorId: string,
    input: RequestNoteUploadUrlInput,
    roles: RoleName[] = [],
  ): Promise<NoteUploadUrlResponse> {
    const classroom = await classroomsRepository.findById(classroomId);
    if (!classroom) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }
    if (!canManageClassroom(classroom, actorId, roles)) {
      throw new AppError(403, 'FORBIDDEN', 'Only the classroom teacher can upload note files');
    }

    const objectKey = buildNoteObjectKey(classroomId, input.fileName);
    const signed = await objectStorageService.createPresignedPutUrl({
      objectKey,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
    });

    return {
      uploadUrl: signed.uploadUrl,
      objectKey,
      expiresInSeconds: signed.expiresInSeconds,
      requiredHeaders: signed.requiredHeaders,
    };
  },

  async finalizeNoteAttachment(
    classroomId: string,
    noteId: string,
    actorId: string,
    input: FinalizeNoteAttachmentInput,
    roles: RoleName[] = [],
  ): Promise<NoteAttachment> {
    const classroom = await classroomsRepository.findById(classroomId);
    if (!classroom) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }
    if (!canManageClassroom(classroom, actorId, roles)) {
      throw new AppError(403, 'FORBIDDEN', 'Only the classroom teacher can attach note files');
    }

    const expectedPrefix = `classrooms/${classroomId}/`;
    if (!input.objectKey.startsWith(expectedPrefix) || input.objectKey.includes('..')) {
      throw new AppError(403, 'FORBIDDEN', 'Invalid object key for this classroom');
    }

    const note = await classroomsRepository.findNoteById(classroomId, noteId);
    if (!note) {
      throw new AppError(404, 'NOT_FOUND', 'Class note not found');
    }

    // Verify actual uploaded object via HeadObject (never trust client-reported size/type blindly)
    let head: { contentLength: number; contentType: string | null };
    try {
      head = await objectStorageService.headObject(input.objectKey);
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(400, 'VALIDATION_ERROR', 'Uploaded file could not be verified in storage');
    }

    if (head.contentLength <= 0 || head.contentLength > MAX_NOTE_ATTACHMENT_BYTES) {
      await objectStorageService.deleteObject(input.objectKey).catch(() => {});
      throw new AppError(400, 'VALIDATION_ERROR', 'Uploaded file exceeds the 25 MB limit or is empty');
    }

    const allowedSet = new Set<string>(ALLOWED_NOTE_MIME_TYPES);
    const verifiedMime = head.contentType?.split(';')[0]?.trim().toLowerCase() ?? input.mimeType;
    if (!allowedSet.has(verifiedMime)) {
      await objectStorageService.deleteObject(input.objectKey).catch(() => {});
      throw new AppError(400, 'VALIDATION_ERROR', 'Uploaded file type is not allowed');
    }

    const safeName = sanitizeFileName(input.fileName);
    const latest = await classroomsRepository.findLatestAttachmentVersion(noteId, safeName);
    const version = (latest?.version ?? 0) + 1;

    const created = await classroomsRepository.createNoteAttachment({
      noteId,
      classroomId,
      uploaderId: actorId,
      fileName: safeName,
      objectKey: input.objectKey,
      mimeType: verifiedMime,
      sizeBytes: head.contentLength,
      sha256Hash: input.sha256Hash ?? null,
      version,
    });

    // Notify APPROVED classroom members only
    const memberInfo = await classroomsRepository.findClassroomMemberIds(classroomId);
    if (memberInfo) {
      await Promise.all(
        memberInfo.members.map((m) =>
          notificationQueue.add('classroom-note-attachment', {
            userId: m.studentId,
            channel: 'IN_APP',
            type: 'CLASSROOM_NOTE_ATTACHMENT',
            title: `[${classroom.name}] New attachment on "${note.title}"`,
            body: `${safeName} (v${version}) has been uploaded to class notes.`,
            metadata: { classroomId, noteId, attachmentId: created.id },
          }),
        ),
      );
    }

    return formatAttachment(created);
  },

  async getNoteAttachmentDownloadUrl(
    classroomId: string,
    attachmentId: string,
    userId: string,
    roles: RoleName[] = [],
  ): Promise<NoteAttachmentDownloadResponse> {
    await assertApprovedOrManager(classroomId, userId, roles);

    const attachment = await classroomsRepository.findNoteAttachment(classroomId, attachmentId);
    if (!attachment) {
      throw new AppError(404, 'NOT_FOUND', 'Attachment not found');
    }

    const signed = await objectStorageService.createPresignedGetUrl({
      objectKey: attachment.objectKey,
      fileName: attachment.fileName,
      mimeType: attachment.mimeType,
    });

    return {
      downloadUrl: signed.downloadUrl,
      fileName: attachment.fileName,
      mimeType: attachment.mimeType,
      expiresInSeconds: signed.expiresInSeconds,
    };
  },

  async deleteNoteAttachment(
    classroomId: string,
    attachmentId: string,
    actorId: string,
    roles: RoleName[] = [],
  ) {
    const classroom = await classroomsRepository.findById(classroomId);
    if (!classroom) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }
    if (!canManageClassroom(classroom, actorId, roles)) {
      throw new AppError(403, 'FORBIDDEN', 'Only the classroom teacher can delete attachments');
    }

    const existing = await classroomsRepository.findNoteAttachment(classroomId, attachmentId);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Attachment not found');
    }

    await classroomsRepository.deleteNoteAttachment(classroomId, attachmentId);
    await objectStorageService.deleteObject(existing.objectKey).catch(() => {});
    return { deleted: true };
  },
};

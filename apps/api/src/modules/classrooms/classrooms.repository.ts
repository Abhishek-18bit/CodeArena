import { ClassroomJoinRequestStatus, ExecutionMode, Verdict } from '@prisma/client';
import { prisma } from '../../config/database.js';
import type {
  CreateAssignmentInput,
  CreateClassroomInput,
  CreateClassroomNoteInput,
  UpdateClassroomInput,
  UpdateClassroomMemberInput,
  UpdateClassroomNoteInput,
} from './classrooms.schema.js';

const approvedMemberCount = {
  select: {
    members: { where: { status: ClassroomJoinRequestStatus.APPROVED } },
    assignments: true,
  },
};

export const classroomsRepository = {
  listForUser(userId: string) {
    return prisma.classroom.findMany({
      where: {
        OR: [
          { teacherId: userId },
          {
            members: {
              some: {
                studentId: userId,
                status: {
                  in: [ClassroomJoinRequestStatus.APPROVED, ClassroomJoinRequestStatus.PENDING],
                },
              },
            },
          },
        ],
      },
      orderBy: { createdAt: 'desc' },
      include: {
        teacher: { select: { name: true } },
        _count: approvedMemberCount,
        members: {
          where: { studentId: userId },
          select: { status: true },
          take: 1,
        },
      },
    });
  },

  create(teacherId: string, joinCode: string, input: CreateClassroomInput) {
    return prisma.classroom.create({
      data: {
        teacherId,
        joinCode,
        name: input.name,
        description: input.description,
        section: input.section,
        requiresApproval: input.requiresApproval ?? false,
      },
      include: {
        teacher: { select: { name: true } },
        _count: approvedMemberCount,
      },
    });
  },

  updateClassroom(classroomId: string, input: UpdateClassroomInput) {
    return prisma.classroom.update({
      where: { id: classroomId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.section !== undefined ? { section: input.section } : {}),
        ...(input.isJoinLocked !== undefined ? { isJoinLocked: input.isJoinLocked } : {}),
        ...(input.requiresApproval !== undefined
          ? { requiresApproval: input.requiresApproval }
          : {}),
      },
      include: {
        teacher: { select: { name: true } },
        _count: approvedMemberCount,
      },
    });
  },

  updateJoinCode(classroomId: string, joinCode: string) {
    return prisma.classroom.update({
      where: { id: classroomId },
      data: { joinCode },
      include: {
        teacher: { select: { name: true } },
        _count: approvedMemberCount,
      },
    });
  },

  findByJoinCode(joinCode: string) {
    return prisma.classroom.findUnique({
      where: { joinCode },
      include: {
        teacher: { select: { name: true } },
        _count: approvedMemberCount,
      },
    });
  },

  findMembership(classroomId: string, studentId: string) {
    return prisma.classroomMember.findUnique({
      where: { classroomId_studentId: { classroomId, studentId } },
    });
  },

  addMember(
    classroomId: string,
    studentId: string,
    rollNumber = '',
    section = '',
    status: ClassroomJoinRequestStatus = ClassroomJoinRequestStatus.APPROVED,
    reviewedById?: string,
  ) {
    const now = new Date();
    return prisma.classroomMember.create({
      data: {
        classroomId,
        studentId,
        rollNumber,
        section,
        status,
        requestedAt: now,
        reviewedAt: status === ClassroomJoinRequestStatus.APPROVED ? now : null,
        reviewedById: status === ClassroomJoinRequestStatus.APPROVED ? (reviewedById ?? null) : null,
      },
    });
  },

  reRequestMembership(
    classroomId: string,
    studentId: string,
    rollNumber: string,
    section: string,
    status: ClassroomJoinRequestStatus,
  ) {
    const now = new Date();
    return prisma.classroomMember.update({
      where: { classroomId_studentId: { classroomId, studentId } },
      data: {
        rollNumber,
        section,
        status,
        requestedAt: now,
        reviewedAt: status === ClassroomJoinRequestStatus.APPROVED ? now : null,
        reviewedById: null,
      },
    });
  },

  listMembers(classroomId: string, status?: ClassroomJoinRequestStatus) {
    return prisma.classroomMember.findMany({
      where: {
        classroomId,
        ...(status ? { status } : { status: ClassroomJoinRequestStatus.APPROVED }),
      },
      orderBy: [{ rollNumber: 'asc' }, { requestedAt: 'asc' }],
      include: {
        student: { select: { id: true, name: true, email: true } },
      },
    });
  },

  reviewMember(
    classroomId: string,
    studentId: string,
    status: ClassroomJoinRequestStatus,
    reviewedById: string,
  ) {
    const now = new Date();
    return prisma.classroomMember.update({
      where: { classroomId_studentId: { classroomId, studentId } },
      data: {
        status,
        reviewedAt: now,
        reviewedById,
        ...(status === ClassroomJoinRequestStatus.APPROVED ? { joinedAt: now } : {}),
      },
      include: {
        student: { select: { id: true, name: true, email: true } },
      },
    });
  },

  updateMember(classroomId: string, studentId: string, input: UpdateClassroomMemberInput) {
    return prisma.classroomMember.update({
      where: { classroomId_studentId: { classroomId, studentId } },
      data: {
        ...(input.rollNumber !== undefined ? { rollNumber: input.rollNumber } : {}),
        ...(input.section !== undefined ? { section: input.section } : {}),
      },
      include: {
        student: { select: { id: true, name: true, email: true } },
      },
    });
  },

  removeMember(classroomId: string, studentId: string, reviewedById?: string) {
    return prisma.classroomMember.updateMany({
      where: { classroomId, studentId, status: { not: ClassroomJoinRequestStatus.REMOVED } },
      data: {
        status: ClassroomJoinRequestStatus.REMOVED,
        reviewedAt: new Date(),
        reviewedById: reviewedById ?? null,
      },
    });
  },

  findById(classroomId: string) {
    return prisma.classroom.findUnique({
      where: { id: classroomId },
      include: {
        teacher: { select: { name: true } },
        _count: approvedMemberCount,
        assignments: {
          orderBy: { createdAt: 'desc' },
          include: {
            problem: { select: { id: true, title: true, difficulty: true } },
          },
        },
      },
    });
  },

  createAssignment(classroomId: string, input: CreateAssignmentInput) {
    return prisma.classroomAssignment.create({
      data: {
        classroomId,
        problemId: input.problemId,
        title: input.title,
        points: input.points,
        dueAt: input.dueAt ? new Date(input.dueAt) : null,
      },
      include: {
        problem: { select: { id: true, title: true, difficulty: true } },
      },
    });
  },

  async getGradebookData(classroomId: string) {
    const classroom = await prisma.classroom.findUnique({
      where: { id: classroomId },
      include: {
        members: {
          where: { status: ClassroomJoinRequestStatus.APPROVED },
          orderBy: [{ rollNumber: 'asc' }, { joinedAt: 'asc' }],
          include: {
            student: { select: { id: true, name: true, email: true } },
          },
        },
        assignments: {
          select: { problemId: true, points: true },
        },
      },
    });

    if (!classroom) return null;

    const studentIds = classroom.members.map((m) => m.studentId);
    const problemIds = classroom.assignments.map((a) => a.problemId);

    const acceptedSubmissions =
      studentIds.length > 0 && problemIds.length > 0
        ? await prisma.submission.findMany({
            where: {
              userId: { in: studentIds },
              problemId: { in: problemIds },
              mode: ExecutionMode.SUBMIT,
              verdict: Verdict.ACCEPTED,
            },
            select: { userId: true, problemId: true },
            distinct: ['userId', 'problemId'],
          })
        : [];

    return { classroom, acceptedSubmissions };
  },

  async getAssignmentSubmissions(classroomId: string, problemId: string) {
    const classroom = await prisma.classroom.findUnique({
      where: { id: classroomId },
      include: {
        members: {
          where: { status: ClassroomJoinRequestStatus.APPROVED },
          select: { studentId: true },
        },
      },
    });
    if (!classroom) return null;

    const studentIds = classroom.members.map((m) => m.studentId);
    if (studentIds.length === 0) return { classroom, submissions: [] };

    const submissions = await prisma.submission.findMany({
      where: {
        userId: { in: studentIds },
        problemId,
        mode: ExecutionMode.SUBMIT,
      },
      orderBy: { createdAt: 'desc' },
      distinct: ['userId'],
      select: {
        userId: true,
        sourceCode: true,
        user: { select: { name: true } },
      },
    });

    return { classroom, submissions };
  },

  findClassroomMemberIds(classroomId: string) {
    return prisma.classroom.findUnique({
      where: { id: classroomId },
      select: {
        id: true,
        name: true,
        teacherId: true,
        members: {
          where: { status: ClassroomJoinRequestStatus.APPROVED },
          select: { studentId: true },
        },
      },
    });
  },

  listAnnouncements(classroomId: string) {
    return prisma.classroomAnnouncement.findMany({
      where: { classroomId },
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
      include: {
        author: { select: { name: true } },
      },
    });
  },

  createAnnouncement(
    classroomId: string,
    authorId: string,
    title: string,
    bodyMarkdown: string,
    isPinned: boolean,
  ) {
    return prisma.classroomAnnouncement.create({
      data: { classroomId, authorId, title, bodyMarkdown, isPinned },
      include: { author: { select: { name: true } } },
    });
  },

  updateAnnouncementPin(classroomId: string, announcementId: string, isPinned: boolean) {
    return prisma.classroomAnnouncement.findFirst({
      where: { id: announcementId, classroomId },
      select: { id: true },
    }).then((found) => {
      if (!found) return null;
      return prisma.classroomAnnouncement.update({
        where: { id: announcementId },
        data: { isPinned },
        include: { author: { select: { name: true } } },
      });
    });
  },

  deleteAnnouncement(classroomId: string, announcementId: string) {
    return prisma.classroomAnnouncement.deleteMany({
      where: { id: announcementId, classroomId },
    });
  },

  listNotes(classroomId: string) {
    return prisma.classroomNote.findMany({
      where: { classroomId },
      orderBy: { updatedAt: 'desc' },
      include: {
        author: { select: { name: true } },
        attachments: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });
  },

  findNoteById(classroomId: string, noteId: string) {
    return prisma.classroomNote.findFirst({
      where: { id: noteId, classroomId },
      select: { id: true, title: true, classroomId: true },
    });
  },

  createNote(classroomId: string, authorId: string, input: CreateClassroomNoteInput) {
    return prisma.classroomNote.create({
      data: {
        classroomId,
        authorId,
        title: input.title,
        contentMarkdown: input.contentMarkdown,
        tagIds: input.tagIds,
      },
      include: {
        author: { select: { name: true } },
        attachments: { orderBy: { createdAt: 'desc' } },
      },
    });
  },

  updateNote(classroomId: string, noteId: string, input: UpdateClassroomNoteInput) {
    return prisma.classroomNote
      .findFirst({
        where: { id: noteId, classroomId },
        select: { id: true },
      })
      .then((found) => {
        if (!found) return null;
        return prisma.classroomNote.update({
          where: { id: noteId },
          data: {
            ...(input.title !== undefined ? { title: input.title } : {}),
            ...(input.contentMarkdown !== undefined
              ? { contentMarkdown: input.contentMarkdown }
              : {}),
            ...(input.tagIds !== undefined ? { tagIds: input.tagIds } : {}),
          },
          include: {
            author: { select: { name: true } },
            attachments: { orderBy: { createdAt: 'desc' } },
          },
        });
      });
  },

  deleteNote(classroomId: string, noteId: string) {
    return prisma.classroomNote.deleteMany({
      where: { id: noteId, classroomId },
    });
  },

  findLatestAttachmentVersion(noteId: string, fileName: string) {
    return prisma.classroomNoteAttachment.findFirst({
      where: { noteId, fileName },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
  },

  createNoteAttachment(data: {
    noteId: string;
    classroomId: string;
    uploaderId: string;
    fileName: string;
    objectKey: string;
    mimeType: string;
    sizeBytes: number;
    sha256Hash: string | null;
    version: number;
  }) {
    return prisma.classroomNoteAttachment.create({ data });
  },

  findNoteAttachment(classroomId: string, attachmentId: string) {
    return prisma.classroomNoteAttachment.findFirst({
      where: { id: attachmentId, classroomId },
    });
  },

  deleteNoteAttachment(classroomId: string, attachmentId: string) {
    return prisma.classroomNoteAttachment.deleteMany({
      where: { id: attachmentId, classroomId },
    });
  },
};

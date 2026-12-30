import { ExecutionMode, Verdict } from '@prisma/client';
import { prisma } from '../../config/database.js';
import type { CreateAssignmentInput, CreateClassroomInput } from './classrooms.schema.js';

export const classroomsRepository = {
  listForUser(userId: string) {
    return prisma.classroom.findMany({
      where: {
        OR: [{ teacherId: userId }, { members: { some: { studentId: userId } } }],
      },
      orderBy: { createdAt: 'desc' },
      include: {
        teacher: { select: { name: true } },
        _count: { select: { members: true, assignments: true } },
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
      },
      include: {
        teacher: { select: { name: true } },
        _count: { select: { members: true, assignments: true } },
      },
    });
  },

  findByJoinCode(joinCode: string) {
    return prisma.classroom.findUnique({
      where: { joinCode },
      include: {
        teacher: { select: { name: true } },
        _count: { select: { members: true, assignments: true } },
      },
    });
  },

  findMembership(classroomId: string, studentId: string) {
    return prisma.classroomMember.findUnique({
      where: { classroomId_studentId: { classroomId, studentId } },
    });
  },

  addMember(classroomId: string, studentId: string) {
    return prisma.classroomMember.create({
      data: { classroomId, studentId },
    });
  },

  findById(classroomId: string) {
    return prisma.classroom.findUnique({
      where: { id: classroomId },
      include: {
        teacher: { select: { name: true } },
        _count: { select: { members: true, assignments: true } },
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
        members: { select: { studentId: true } },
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
        members: { select: { studentId: true } },
      },
    });
  },
};

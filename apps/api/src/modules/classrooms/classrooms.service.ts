import { randomBytes } from 'node:crypto';
import type {
  ClassroomAssignmentItem,
  ClassroomDetail,
  ClassroomGradebookRow,
  ClassroomSummary,
  Difficulty,
  PlagiarismMatch,
} from '@codearena/shared-types';
import { AppError } from '../../shared/errors.js';
import { notificationQueue } from '../../queues/notification.queue.js';
import { classroomsRepository } from './classrooms.repository.js';
import type {
  ClassroomAnnouncementInput,
  CreateAssignmentInput,
  CreateClassroomInput,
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

function formatSummary(c: {
  id: string;
  name: string;
  description: string;
  joinCode: string;
  teacherId: string;
  teacher: { name: string };
  _count: { members: number; assignments: number };
}): ClassroomSummary {
  return {
    id: c.id,
    name: c.name,
    description: c.description,
    joinCode: c.joinCode,
    teacherId: c.teacherId,
    teacherName: c.teacher.name,
    studentCount: c._count.members,
    assignmentCount: c._count.assignments,
  };
}

export const classroomsService = {
  async listMine(userId: string): Promise<ClassroomSummary[]> {
    const rows = await classroomsRepository.listForUser(userId);
    return rows.map(formatSummary);
  },

  async create(teacherId: string, input: CreateClassroomInput): Promise<ClassroomSummary> {
    const created = await classroomsRepository.create(teacherId, generateJoinCode(), input);
    return formatSummary(created);
  },

  async join(studentId: string, joinCode: string): Promise<ClassroomSummary> {
    const classroom = await classroomsRepository.findByJoinCode(joinCode);
    if (!classroom) {
      throw new AppError(404, 'NOT_FOUND', 'Invalid classroom join code');
    }
    if (classroom.teacherId === studentId) {
      throw new AppError(400, 'VALIDATION_ERROR', 'You are the teacher of this classroom');
    }

    const existing = await classroomsRepository.findMembership(classroom.id, studentId);
    if (existing) {
      throw new AppError(409, 'CONFLICT', 'You are already enrolled in this classroom');
    }

    await classroomsRepository.addMember(classroom.id, studentId);
    return formatSummary({
      ...classroom,
      _count: {
        members: classroom._count.members + 1,
        assignments: classroom._count.assignments,
      },
    });
  },

  async getById(classroomId: string, userId: string): Promise<ClassroomDetail> {
    const classroom = await classroomsRepository.findById(classroomId);
    if (!classroom) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }

    if (classroom.teacherId !== userId) {
      const membership = await classroomsRepository.findMembership(classroom.id, userId);
      if (!membership) {
        throw new AppError(403, 'FORBIDDEN', 'You do not have access to this classroom');
      }
    }

    return {
      ...formatSummary(classroom),
      assignments: classroom.assignments.map((a) => ({
        id: a.id,
        problemId: a.problem.id,
        problemTitle: a.problem.title,
        difficulty: a.problem.difficulty as Difficulty,
        title: a.title,
        points: a.points,
        dueAt: a.dueAt ? a.dueAt.toISOString() : null,
      })),
    };
  },

  async createAssignment(
    classroomId: string,
    teacherId: string,
    input: CreateAssignmentInput,
  ): Promise<ClassroomAssignmentItem> {
    const classroom = await classroomsRepository.findById(classroomId);
    if (!classroom) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }
    if (classroom.teacherId !== teacherId) {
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

  async gradebook(classroomId: string, teacherId: string): Promise<ClassroomGradebookRow[]> {
    const data = await classroomsRepository.getGradebookData(classroomId);
    if (!data) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }
    if (data.classroom.teacherId !== teacherId) {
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
        solvedAssignments,
        totalAssignments: data.classroom.assignments.length,
        totalPoints,
      };
    });
  },

  async similarity(
    classroomId: string,
    teacherId: string,
    problemId: string,
  ): Promise<PlagiarismMatch[]> {
    const data = await classroomsRepository.getAssignmentSubmissions(classroomId, problemId);
    if (!data) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }
    if (data.classroom.teacherId !== teacherId) {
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
    const header = 'studentName,studentEmail,solvedAssignments,totalAssignments,totalPoints';
    const lines = rows.map((r) =>
      [
        `"${r.studentName.replace(/"/g, '""')}"`,
        `"${r.studentEmail.replace(/"/g, '""')}"`,
        r.solvedAssignments,
        r.totalAssignments,
        r.totalPoints,
      ].join(','),
    );
    return [header, ...lines].join('\n');
  },

  async announce(classroomId: string, teacherId: string, input: ClassroomAnnouncementInput) {
    const classroom = await classroomsRepository.findClassroomMemberIds(classroomId);
    if (!classroom) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found');
    }
    if (classroom.teacherId !== teacherId) {
      throw new AppError(403, 'FORBIDDEN', 'Only the classroom teacher can post announcements');
    }

    await Promise.all(
      classroom.members.map((member) =>
        notificationQueue.add('classroom-announcement', {
          userId: member.studentId,
          channel: 'IN_APP',
          type: 'CLASSROOM_ANNOUNCEMENT',
          title: `[${classroom.name}] ${input.title}`,
          body: input.body,
          metadata: { classroomId: classroom.id },
        }),
      ),
    );

    return { notifiedCount: classroom.members.length };
  },
};

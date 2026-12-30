import { AttemptStatus, ExecutionMode, InviteStatus, Prisma, Verdict } from '@prisma/client';
import { prisma } from '../../config/database.js';
import type { CreateAssessmentInput } from './assessments.schema.js';

export const assessmentsRepository = {
  findOrgMembership(organizationId: string, userId: string) {
    return prisma.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
    });
  },

  listForUserOrganizations(userId: string) {
    return prisma.assessment.findMany({
      where: {
        organization: {
          members: { some: { userId } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  findById(assessmentId: string) {
    return prisma.assessment.findUnique({
      where: { id: assessmentId },
      include: {
        problems: {
          orderBy: { orderIndex: 'asc' },
          include: {
            problem: {
              select: { id: true, slug: true, title: true, difficulty: true },
            },
          },
        },
      },
    });
  },

  createAssessment(input: CreateAssessmentInput) {
    return prisma.assessment.create({
      data: {
        organizationId: input.organizationId,
        title: input.title,
        description: input.description,
        durationMinutes: input.durationMinutes,
        maxCandidates: input.maxCandidates,
        startsAt: new Date(input.startsAt),
        endsAt: new Date(input.endsAt),
        problems: {
          create: input.problems.map((p) => ({
            problemId: p.problemId,
            orderIndex: p.orderIndex,
            points: p.points,
          })),
        },
      },
    });
  },

  countInvites(assessmentId: string) {
    return prisma.assessmentInvite.count({ where: { assessmentId } });
  },

  findInviteByEmail(assessmentId: string, email: string) {
    return prisma.assessmentInvite.findUnique({
      where: { assessmentId_email: { assessmentId, email } },
    });
  },

  createInvite(data: {
    assessmentId: string;
    email: string;
    tokenHash: string;
    expiresAt: Date;
  }) {
    return prisma.assessmentInvite.create({ data });
  },

  findInviteByTokenHash(tokenHash: string) {
    return prisma.assessmentInvite.findUnique({
      where: { tokenHash },
      include: { assessment: true },
    });
  },

  findAttempt(assessmentId: string, userId: string) {
    return prisma.assessmentAttempt.findUnique({
      where: { assessmentId_userId: { assessmentId, userId } },
    });
  },

  async startAttempt(data: {
    assessmentId: string;
    userId: string;
    inviteId: string;
    startedAt: Date;
    deadlineAt: Date;
  }) {
    return prisma.$transaction(async (tx) => {
      await tx.assessmentInvite.update({
        where: { id: data.inviteId },
        data: { status: InviteStatus.ACCEPTED },
      });

      const attempt = await tx.assessmentAttempt.create({
        data: {
          assessmentId: data.assessmentId,
          userId: data.userId,
          inviteId: data.inviteId,
          startedAt: data.startedAt,
          deadlineAt: data.deadlineAt,
          status: AttemptStatus.IN_PROGRESS,
        },
      });

      await tx.assessmentEvent.create({
        data: {
          attemptId: attempt.id,
          eventType: 'ASSESSMENT_STARTED',
        },
      });

      return attempt;
    });
  },

  async calculateAttemptScore(
    userId: string,
    problemIds: string[],
    pointsByProblem: Map<string, number>,
    startedAt: Date,
    deadlineAt: Date,
  ): Promise<number> {
    if (problemIds.length === 0) return 0;

    const acceptedSubmissions = await prisma.submission.findMany({
      where: {
        userId,
        problemId: { in: problemIds },
        mode: ExecutionMode.SUBMIT,
        verdict: Verdict.ACCEPTED,
        createdAt: { gte: startedAt, lte: deadlineAt },
      },
      select: { problemId: true },
      distinct: ['problemId'],
    });

    return acceptedSubmissions.reduce(
      (sum, sub) => sum + (pointsByProblem.get(sub.problemId) ?? 0),
      0,
    );
  },

  async completeAttempt(
    attemptId: string,
    status: AttemptStatus,
    totalScore: number,
    submittedAt?: Date,
  ) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.assessmentAttempt.update({
        where: { id: attemptId },
        data: {
          status,
          totalScore,
          ...(submittedAt ? { submittedAt } : {}),
        },
      });

      await tx.assessmentEvent.create({
        data: {
          attemptId,
          eventType: status === AttemptStatus.EXPIRED ? 'ASSESSMENT_EXPIRED' : 'ASSESSMENT_SUBMITTED',
          metadata: { totalScore },
        },
      });

      return updated;
    });
  },

  getReportData(assessmentId: string) {
    return prisma.assessmentInvite.findMany({
      where: { assessmentId },
      include: {
        attempt: {
          include: {
            user: {
              select: { name: true, email: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  },

  createIntegrityEvent(
    attemptId: string,
    eventType: string,
    metadata?: Record<string, unknown>,
  ) {
    return prisma.assessmentEvent.create({
      data: {
        attemptId,
        eventType,
        metadata: metadata ? (metadata as Prisma.InputJsonValue) : undefined,
      },
    });
  },

  createCodeSnapshot(data: {
    attemptId: string;
    problemId: string;
    language: string;
    sourceCode: string;
  }) {
    return prisma.codeSnapshot.create({
      data,
    });
  },

  findAttemptById(attemptId: string) {
    return prisma.assessmentAttempt.findUnique({
      where: { id: attemptId },
    });
  },

  listAttemptsByAssessment(assessmentId: string) {
    return prisma.assessmentAttempt.findMany({
      where: { assessmentId },
      orderBy: { startedAt: 'desc' },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });
  },

  listCodeSnapshots(attemptId: string) {
    return prisma.codeSnapshot.findMany({
      where: { attemptId },
      orderBy: { capturedAt: 'asc' },
    });
  },

  createMcq(data: {
    assessmentId: string;
    question: string;
    options: string[];
    correctIndex: number;
    points: number;
  }) {
    return prisma.assessmentMcq.create({
      data,
    });
  },

  listPublicMcqs(assessmentId: string) {
    return prisma.assessmentMcq.findMany({
      where: { assessmentId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        question: true,
        options: true,
        points: true,
        createdAt: true,
      },
    });
  },

  findMcqById(mcqId: string) {
    return prisma.assessmentMcq.findUnique({
      where: { id: mcqId },
    });
  },

  findMcqAnswerEvents(attemptId: string) {
    return prisma.assessmentEvent.findMany({
      where: { attemptId, eventType: 'MCQ_ANSWER' },
    });
  },

  incrementAttemptScore(attemptId: string, points: number) {
    return prisma.assessmentAttempt.update({
      where: { id: attemptId },
      data: {
        totalScore: { increment: points },
      },
    });
  },
};

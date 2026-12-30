import { ExecutionMode, type SubmissionLanguage, Verdict } from '@prisma/client';
import { prisma } from '../../config/database.js';

export const submissionsRepository = {
  findPublishedProblemById(problemId: string) {
    return prisma.problem.findFirst({
      where: { id: problemId, isPublished: true },
      select: {
        id: true,
        currentVersionId: true,
      },
    });
  },

  createSubmission(data: {
    userId: string;
    problemId: string;
    problemVersionId: string | null;
    contestId?: string;
    mode: ExecutionMode;
    language: SubmissionLanguage;
    sourceCode: string;
    stdin?: string;
  }) {
    return prisma.submission.create({
      data,
      select: {
        id: true,
        verdict: true,
      },
    });
  },

  findActiveContestParticipation(contestId: string, userId: string, problemId: string) {
    return prisma.contest.findFirst({
      where: {
        id: contestId,
        problems: { some: { problemId } },
        participants: { some: { userId } },
      },
      select: {
        id: true,
        startsAt: true,
        endsAt: true,
      },
    });
  },

  async listByUser(userId: string, query: { problemId?: string; page: number; limit: number }) {
    const where = {
      userId,
      ...(query.problemId ? { problemId: query.problemId } : {}),
    };
    const skip = (query.page - 1) * query.limit;

    const [total, items] = await Promise.all([
      prisma.submission.count({ where }),
      prisma.submission.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          problemId: true,
          mode: true,
          language: true,
          verdict: true,
          executionTimeMs: true,
          memoryKb: true,
          createdAt: true,
        },
      }),
    ]);

    return { total, items };
  },

  findById(id: string) {
    return prisma.submission.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
        problemId: true,
        mode: true,
        language: true,
        sourceCode: true,
        stdin: true,
        verdict: true,
        executionTimeMs: true,
        memoryKb: true,
        compileOutput: true,
        createdAt: true,
      },
    });
  },

  findResultsBySubmissionId(submissionId: string) {
    return prisma.submissionResult.findMany({
      where: { submissionId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        testCaseId: true,
        verdict: true,
        executionTimeMs: true,
        memoryKb: true,
        stdout: true,
        stderr: true,
        testCase: {
          select: {
            isHidden: true,
          },
        },
      },
    });
  },

  listReviews(submissionId: string) {
    return prisma.submissionReview.findMany({
      where: { submissionId },
      orderBy: { createdAt: 'asc' },
      include: {
        teacher: { select: { name: true } },
      },
    });
  },

  createReview(submissionId: string, teacherId: string, comment: string) {
    return prisma.submissionReview.create({
      data: { submissionId, teacherId, comment },
      include: {
        teacher: { select: { name: true } },
      },
    });
  },

  findAcceptedMetricsForBenchmark(problemId: string, language: SubmissionLanguage) {
    return prisma.submission.findMany({
      where: {
        problemId,
        language,
        mode: ExecutionMode.SUBMIT,
        verdict: Verdict.ACCEPTED,
      },
      orderBy: { createdAt: 'desc' },
      take: 500,
      select: {
        id: true,
        executionTimeMs: true,
        memoryKb: true,
      },
    });
  },
};

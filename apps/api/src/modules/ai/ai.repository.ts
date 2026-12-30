import { ExecutionMode, Verdict } from '@prisma/client';
import { prisma } from '../../config/database.js';

export const aiRepository = {
  findProblemForHint(problemId: string) {
    return prisma.problem.findFirst({
      where: { id: problemId, isPublished: true },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        constraints: true,
        difficulty: true,
        problemTags: {
          select: {
            tag: { select: { name: true, slug: true } },
          },
        },
      },
    });
  },

  findProblemWithSampleCases(problemId: string) {
    return prisma.problem.findFirst({
      where: { id: problemId, isPublished: true },
      select: {
        id: true,
        title: true,
        description: true,
        constraints: true,
        difficulty: true,
        problemTags: {
          select: { tag: { select: { name: true } } },
        },
        testCases: {
          where: { isHidden: false },
          orderBy: { orderIndex: 'asc' },
          take: 2,
          select: { input: true },
        },
      },
    });
  },

  async findUnsolvedProblemsByTopics(userId: string, topicSlugs: string[], limit = 5) {
    const solved = await prisma.submission.findMany({
      where: { userId, mode: ExecutionMode.SUBMIT, verdict: Verdict.ACCEPTED },
      select: { problemId: true },
      distinct: ['problemId'],
    });
    const solvedIds = solved.map((s) => s.problemId);

    return prisma.problem.findMany({
      where: {
        isPublished: true,
        ...(solvedIds.length > 0 ? { id: { notIn: solvedIds } } : {}),
        ...(topicSlugs.length > 0
          ? { problemTags: { some: { tag: { slug: { in: topicSlugs } } } } }
          : {}),
      },
      take: limit,
      orderBy: { difficulty: 'asc' },
      select: {
        id: true,
        slug: true,
        title: true,
        difficulty: true,
        problemTags: {
          select: { tag: { select: { name: true, slug: true } } },
        },
      },
    });
  },
};

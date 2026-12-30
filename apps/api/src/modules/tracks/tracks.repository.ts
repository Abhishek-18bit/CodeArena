import { ExecutionMode, Verdict } from '@prisma/client';
import { prisma } from '../../config/database.js';

export const tracksRepository = {
  listTracks() {
    return prisma.studyTrack.findMany({
      orderBy: { createdAt: 'asc' },
      include: {
        problems: {
          orderBy: { orderIndex: 'asc' },
          include: {
            problem: {
              select: {
                id: true,
                slug: true,
                title: true,
                difficulty: true,
                problemTags: {
                  select: { tag: { select: { id: true, name: true, slug: true } } },
                },
              },
            },
          },
        },
      },
    });
  },

  findBySlug(slug: string) {
    return prisma.studyTrack.findUnique({
      where: { slug },
      include: {
        problems: {
          orderBy: { orderIndex: 'asc' },
          include: {
            problem: {
              select: {
                id: true,
                slug: true,
                title: true,
                difficulty: true,
                problemTags: {
                  select: { tag: { select: { id: true, name: true, slug: true } } },
                },
              },
            },
          },
        },
      },
    });
  },

  async findSolvedProblemIds(userId: string): Promise<Set<string>> {
    const rows = await prisma.submission.findMany({
      where: { userId, mode: ExecutionMode.SUBMIT, verdict: Verdict.ACCEPTED },
      select: { problemId: true },
      distinct: ['problemId'],
    });
    return new Set(rows.map((r) => r.problemId));
  },
};

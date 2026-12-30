import type { Prisma } from '@prisma/client';
import { ExecutionMode, Verdict } from '@prisma/client';
import { prisma } from '../../config/database.js';
import type { CreateProblemInput, ProblemListQuery, UpdateProblemInput } from './problems.schema.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function idOrSlugWhere(idOrSlug: string): Prisma.ProblemWhereInput {
  return UUID_REGEX.test(idOrSlug) ? { id: idOrSlug } : { slug: idOrSlug };
}

async function orgVisibilityFilter(userId?: string): Promise<Prisma.ProblemWhereInput> {
  if (!userId) {
    return { organizationId: null };
  }
  const memberships = await prisma.organizationMember.findMany({
    where: { userId },
    select: { organizationId: true },
  });
  const orgIds = memberships.map((m) => m.organizationId);
  if (orgIds.length === 0) {
    return { organizationId: null };
  }
  return {
    OR: [{ organizationId: null }, { organizationId: { in: orgIds } }],
  };
}

export const problemsRepository = {
  async listPublished(query: ProblemListQuery, userId?: string) {
    const visibility = await orgVisibilityFilter(userId);
    const where: Prisma.ProblemWhereInput = {
      isPublished: true,
      AND: [visibility],
      ...(query.difficulty ? { difficulty: query.difficulty } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { slug: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(query.topic
        ? {
            problemTags: {
              some: {
                tag: { slug: query.topic.toLowerCase() },
              },
            },
          }
        : {}),
      ...(query.bookmarked && userId
        ? {
            bookmarks: {
              some: { userId },
            },
          }
        : {}),
    };

    const skip = (query.page - 1) * query.limit;

    const [total, items] = await Promise.all([
      prisma.problem.count({ where }),
      prisma.problem.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          slug: true,
          title: true,
          difficulty: true,
          problemTags: {
            select: {
              tag: {
                select: { id: true, name: true, slug: true },
              },
            },
          },
          bookmarks: userId
            ? {
                where: { userId },
                select: { id: true },
              }
            : false,
        },
      }),
    ]);

    return { total, items };
  },

  async findPublishedByIdOrSlug(idOrSlug: string, userId?: string) {
    const visibility = await orgVisibilityFilter(userId);
    return prisma.problem.findFirst({
      where: {
        ...idOrSlugWhere(idOrSlug),
        isPublished: true,
        AND: [visibility],
      },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        constraints: true,
        difficulty: true,
        timeLimitMs: true,
        memoryLimitKb: true,
        sqlSetupSql: true,
        // Never select referenceSolution in public queries
        problemTags: {
          select: {
            tag: {
              select: { id: true, name: true, slug: true },
            },
          },
        },
        testCases: {
          where: { isHidden: false },
          orderBy: { orderIndex: 'asc' },
          select: {
            id: true,
            input: true,
            expectedOutput: true,
            orderIndex: true,
          },
        },
        bookmarks: userId
          ? {
              where: { userId },
              select: { id: true },
            }
          : false,
      },
    });
  },

  findById(id: string) {
    return prisma.problem.findUnique({
      where: { id },
      select: { id: true, slug: true, title: true, description: true, constraints: true },
    });
  },

  async findSampleTestCases(idOrSlug: string) {
    const problem = await prisma.problem.findFirst({
      where: {
        ...idOrSlugWhere(idOrSlug),
        isPublished: true,
      },
      select: {
        id: true,
        testCases: {
          where: { isHidden: false },
          orderBy: { orderIndex: 'asc' },
          select: {
            id: true,
            input: true,
            expectedOutput: true,
            orderIndex: true,
          },
        },
      },
    });

    return problem;
  },

  async addBookmark(userId: string, problemId: string) {
    return prisma.problemBookmark.upsert({
      where: { userId_problemId: { userId, problemId } },
      update: {},
      create: { userId, problemId },
    });
  },

  async removeBookmark(userId: string, problemId: string) {
    return prisma.problemBookmark.deleteMany({
      where: { userId, problemId },
    });
  },

  async createProblem(input: CreateProblemInput) {
    return prisma.$transaction(async (tx) => {
      const tags = input.tagSlugs.length
        ? await tx.tag.findMany({ where: { slug: { in: input.tagSlugs } } })
        : [];

      const created = await tx.problem.create({
        data: {
          slug: input.slug,
          title: input.title,
          description: input.description,
          constraints: input.constraints,
          difficulty: input.difficulty,
          timeLimitMs: input.timeLimitMs,
          memoryLimitKb: input.memoryLimitKb,
          isPublished: input.isPublished,
          organizationId: input.organizationId ?? null,
          referenceSolution: input.referenceSolution,
          editorial: input.editorial,
          sqlSetupSql: input.sqlSetupSql ?? null,
          problemTags: {
            create: tags.map((tag) => ({ tagId: tag.id })),
          },
          testCases: {
            create: input.testCases,
          },
          versions: {
            create: {
              versionNumber: 1,
              title: input.title,
              description: input.description,
              constraints: input.constraints,
            },
          },
        },
        include: {
          versions: true,
          problemTags: { include: { tag: true } },
        },
      });

      if (created.versions[0]) {
        await tx.problem.update({
          where: { id: created.id },
          data: { currentVersionId: created.versions[0].id },
        });
      }

      return created;
    });
  },

  async updateProblem(id: string, input: UpdateProblemInput) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.problem.findUnique({
        where: { id },
        include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
      });

      if (!existing) return null;

      const { tagSlugs, ...scalarUpdates } = input;

      if (tagSlugs) {
        const tags = await tx.tag.findMany({ where: { slug: { in: tagSlugs } } });
        await tx.problemTag.deleteMany({ where: { problemId: id } });
        if (tags.length > 0) {
          await tx.problemTag.createMany({
            data: tags.map((tag) => ({ problemId: id, tagId: tag.id })),
          });
        }
      }

      const contentChanged =
        input.title !== undefined ||
        input.description !== undefined ||
        input.constraints !== undefined;

      let nextVersionId = existing.currentVersionId;
      if (contentChanged) {
        const latestVersion = existing.versions[0]?.versionNumber ?? 0;
        const version = await tx.problemVersion.create({
          data: {
            problemId: id,
            versionNumber: latestVersion + 1,
            title: input.title ?? existing.title,
            description: input.description ?? existing.description,
            constraints: input.constraints ?? existing.constraints,
          },
        });
        nextVersionId = version.id;
      }

      return tx.problem.update({
        where: { id },
        data: {
          ...scalarUpdates,
          ...(nextVersionId ? { currentVersionId: nextVersionId } : {}),
        },
        include: {
          problemTags: { include: { tag: true } },
        },
      });
    });
  },

  deleteProblem(id: string) {
    return prisma.problem.delete({
      where: { id },
      select: { id: true },
    });
  },

  async findEditorialWithSolveStatus(idOrSlug: string, userId: string) {
    const problem = await prisma.problem.findFirst({
      where: { ...idOrSlugWhere(idOrSlug), isPublished: true },
      select: { id: true, editorial: true },
    });
    if (!problem) return null;

    const accepted = await prisma.submission.findFirst({
      where: {
        userId,
        problemId: problem.id,
        mode: ExecutionMode.SUBMIT,
        verdict: Verdict.ACCEPTED,
      },
      select: { id: true },
    });

    return {
      editorial: problem.editorial,
      hasSolved: Boolean(accepted),
    };
  },

  listDailyCandidates(userId?: string) {
    return prisma.problem.findMany({
      where: {
        isPublished: true,
        organizationId: null,
      },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        slug: true,
        title: true,
        difficulty: true,
        problemTags: {
          select: {
            tag: {
              select: { id: true, name: true, slug: true },
            },
          },
        },
        bookmarks: userId
          ? {
              where: { userId },
              select: { id: true },
            }
          : false,
      },
    });
  },

  async hasAcceptedProblemOnDate(userId: string, problemId: string, dayStart: Date, dayEnd: Date) {
    const match = await prisma.submission.findFirst({
      where: {
        userId,
        problemId,
        mode: ExecutionMode.SUBMIT,
        verdict: Verdict.ACCEPTED,
        createdAt: { gte: dayStart, lt: dayEnd },
      },
      select: { id: true },
    });
    return Boolean(match);
  },
};

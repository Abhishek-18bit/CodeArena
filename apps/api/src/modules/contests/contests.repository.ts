import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import type { CreateContestInput } from './contests.schema.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function idOrSlugWhere(idOrSlug: string): Prisma.ContestWhereInput {
  return UUID_REGEX.test(idOrSlug) ? { id: idOrSlug } : { slug: idOrSlug };
}

export const contestsRepository = {
  async list(page: number, limit: number, userId?: string) {
    const skip = (page - 1) * limit;
    const [total, items] = await Promise.all([
      prisma.contest.count(),
      prisma.contest.findMany({
        skip,
        take: limit,
        orderBy: { startsAt: 'desc' },
        include: {
          _count: { select: { participants: true } },
          participants: userId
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

  findByIdOrSlug(idOrSlug: string, userId?: string) {
    return prisma.contest.findFirst({
      where: idOrSlugWhere(idOrSlug),
      include: {
        _count: { select: { participants: true } },
        participants: userId
          ? {
              where: { userId },
              select: { id: true },
            }
          : false,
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

  findRegistration(contestId: string, userId: string) {
    return prisma.contestParticipant.findUnique({
      where: { contestId_userId: { contestId, userId } },
    });
  },

  registerParticipant(contestId: string, userId: string) {
    return prisma.contestParticipant.create({
      data: { contestId, userId },
    });
  },

  getLeaderboard(contestId: string) {
    return prisma.contestParticipant.findMany({
      where: { contestId },
      orderBy: [{ score: 'desc' }, { penaltyMinutes: 'asc' }, { registeredAt: 'asc' }],
      include: {
        user: {
          select: { id: true, name: true, rating: true, maxRating: true },
        },
      },
    });
  },

  async applyEloRatings(
    contestId: string,
    updates: Array<{
      participantId: string;
      userId: string;
      ratingBefore: number;
      ratingAfter: number;
      ratingDelta: number;
      newMaxRating: number;
    }>,
  ) {
    return prisma.$transaction(async (tx) => {
      for (const item of updates) {
        await tx.contestParticipant.update({
          where: { id: item.participantId },
          data: {
            ratingBefore: item.ratingBefore,
            ratingAfter: item.ratingAfter,
            ratingDelta: item.ratingDelta,
          },
        });
        await tx.user.update({
          where: { id: item.userId },
          data: {
            rating: item.ratingAfter,
            maxRating: item.newMaxRating,
          },
        });
      }

      await tx.contest.update({
        where: { id: contestId },
        data: { ratingsFinalized: true },
      });
    });
  },

  createContest(input: CreateContestInput) {
    return prisma.contest.create({
      data: {
        title: input.title,
        slug: input.slug,
        description: input.description,
        startsAt: new Date(input.startsAt),
        endsAt: new Date(input.endsAt),
        penaltyPerWrongMinutes: input.penaltyPerWrongMinutes,
        problems: {
          create: input.problems.map((p) => ({
            problemId: p.problemId,
            orderIndex: p.orderIndex,
            points: p.points,
          })),
        },
      },
      include: {
        problems: true,
      },
    });
  },
};

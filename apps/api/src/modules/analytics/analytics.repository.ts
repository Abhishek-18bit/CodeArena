import { ExecutionMode } from '@prisma/client';
import { prisma } from '../../config/database.js';

export const analyticsRepository = {
  getSubmitSubmissionsWithProblem(userId: string) {
    return prisma.submission.findMany({
      where: {
        userId,
        mode: ExecutionMode.SUBMIT,
      },
      select: {
        problemId: true,
        verdict: true,
        problem: {
          select: {
            difficulty: true,
            problemTags: {
              select: {
                tag: {
                  select: { id: true, name: true, slug: true },
                },
              },
            },
          },
        },
      },
    });
  },

  getUserActivities(userId: string, sinceDate?: Date) {
    return prisma.userActivity.findMany({
      where: {
        userId,
        ...(sinceDate ? { activityDate: { gte: sinceDate } } : {}),
      },
      orderBy: { activityDate: 'asc' },
      select: {
        activityDate: true,
        submissionsCount: true,
        acceptedCount: true,
        isFreeze: true,
      },
    });
  },

  getAchievementsWithUserUnlocks(userId: string) {
    return prisma.achievement.findMany({
      orderBy: { createdAt: 'asc' },
      include: {
        userAchievements: {
          where: { userId },
          select: { unlockedAt: true },
        },
      },
    });
  },

  getUserStreakMeta(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, xp: true, streakFreezes: true },
    });
  },

  async activateFreezeForDate(userId: string, activityDate: Date) {
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { streakFreezes: true },
      });
      if (!user || user.streakFreezes <= 0) {
        return { ok: false as const, reason: 'NO_FREEZES' as const };
      }

      const existing = await tx.userActivity.findUnique({
        where: { userId_activityDate: { userId, activityDate } },
      });
      if (existing && (existing.submissionsCount > 0 || existing.isFreeze)) {
        return { ok: false as const, reason: 'ALREADY_COVERED' as const };
      }

      await tx.user.update({
        where: { id: userId },
        data: { streakFreezes: { decrement: 1 } },
      });

      await tx.userActivity.upsert({
        where: { userId_activityDate: { userId, activityDate } },
        update: { isFreeze: true },
        create: {
          userId,
          activityDate,
          submissionsCount: 0,
          acceptedCount: 0,
          isFreeze: true,
        },
      });

      return { ok: true as const };
    });
  },
};

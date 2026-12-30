import type {
  AchievementItem,
  DailyActivityItem,
  DashboardAnalytics,
  StreakStatusData,
  TopicAnalyticsItem,
} from '@codearena/shared-types';
import { AppError } from '../../shared/errors.js';
import { analyticsRepository } from './analytics.repository.js';

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function computeStreaks(activityDates: Date[]): { currentStreak: number; longestStreak: number } {
  if (activityDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  const uniqueDays = Array.from(new Set(activityDates.map(toIsoDate))).sort();
  let longestStreak = 1;
  let running = 1;

  for (let i = 1; i < uniqueDays.length; i += 1) {
    const prev = new Date(`${uniqueDays[i - 1]}T00:00:00.000Z`).getTime();
    const curr = new Date(`${uniqueDays[i]}T00:00:00.000Z`).getTime();
    if (curr - prev === 86_400_000) {
      running += 1;
      longestStreak = Math.max(longestStreak, running);
    } else {
      running = 1;
    }
  }

  const today = toIsoDate(new Date());
  const yesterday = toIsoDate(new Date(Date.now() - 86_400_000));
  const lastDay = uniqueDays[uniqueDays.length - 1];

  if (lastDay !== today && lastDay !== yesterday) {
    return { currentStreak: 0, longestStreak };
  }

  let currentStreak = 1;
  for (let i = uniqueDays.length - 2; i >= 0; i -= 1) {
    const curr = new Date(`${uniqueDays[i + 1]}T00:00:00.000Z`).getTime();
    const prev = new Date(`${uniqueDays[i]}T00:00:00.000Z`).getTime();
    if (curr - prev === 86_400_000) {
      currentStreak += 1;
    } else {
      break;
    }
  }

  return { currentStreak, longestStreak };
}

export const analyticsService = {
  async getDashboard(userId: string): Promise<DashboardAnalytics> {
    const [submissions, activities] = await Promise.all([
      analyticsRepository.getSubmitSubmissionsWithProblem(userId),
      analyticsRepository.getUserActivities(userId),
    ]);

    const solvedByDifficulty = new Map<string, string>();
    let acceptedSubmissions = 0;

    for (const sub of submissions) {
      if (sub.verdict === 'ACCEPTED') {
        acceptedSubmissions += 1;
        solvedByDifficulty.set(sub.problemId, sub.problem.difficulty);
      }
    }

    let easySolved = 0;
    let mediumSolved = 0;
    let hardSolved = 0;
    for (const diff of solvedByDifficulty.values()) {
      if (diff === 'EASY') easySolved += 1;
      else if (diff === 'MEDIUM') mediumSolved += 1;
      else if (diff === 'HARD') hardSolved += 1;
    }

    const totalSubmissions = submissions.length;
    const acceptanceRate =
      totalSubmissions > 0 ? Math.round((acceptedSubmissions / totalSubmissions) * 100) : 0;

    const activeDays = activities
      .filter((a) => a.submissionsCount > 0 || Boolean((a as { isFreeze?: boolean }).isFreeze))
      .map((a) => a.activityDate);
    const { currentStreak, longestStreak } = computeStreaks(activeDays);

    return {
      totalSolved: solvedByDifficulty.size,
      easySolved,
      mediumSolved,
      hardSolved,
      totalSubmissions,
      acceptedSubmissions,
      acceptanceRate,
      currentStreak,
      longestStreak,
    };
  },

  async getActivity(userId: string, days: number): Promise<DailyActivityItem[]> {
    const sinceDate = new Date(Date.now() - (days - 1) * 86_400_000);
    const rows = await analyticsRepository.getUserActivities(userId, sinceDate);

    return rows.map((row) => ({
      date: toIsoDate(row.activityDate),
      submissionsCount: row.submissionsCount,
      acceptedCount: row.acceptedCount,
    }));
  },

  async getTopics(userId: string): Promise<TopicAnalyticsItem[]> {
    const submissions = await analyticsRepository.getSubmitSubmissionsWithProblem(userId);

    const topicMap = new Map<
      string,
      {
        tagId: string;
        name: string;
        slug: string;
        solvedProblemIds: Set<string>;
        submissionsCount: number;
        acceptedCount: number;
      }
    >();

    for (const sub of submissions) {
      for (const pt of sub.problem.problemTags) {
        const existing = topicMap.get(pt.tag.id) ?? {
          tagId: pt.tag.id,
          name: pt.tag.name,
          slug: pt.tag.slug,
          solvedProblemIds: new Set<string>(),
          submissionsCount: 0,
          acceptedCount: 0,
        };

        existing.submissionsCount += 1;
        if (sub.verdict === 'ACCEPTED') {
          existing.acceptedCount += 1;
          existing.solvedProblemIds.add(sub.problemId);
        }
        topicMap.set(pt.tag.id, existing);
      }
    }

    return Array.from(topicMap.values())
      .map((item) => ({
        tagId: item.tagId,
        name: item.name,
        slug: item.slug,
        solvedCount: item.solvedProblemIds.size,
        submissionsCount: item.submissionsCount,
        acceptanceRate:
          item.submissionsCount > 0
            ? Math.round((item.acceptedCount / item.submissionsCount) * 100)
            : 0,
      }))
      .sort((a, b) => b.solvedCount - a.solvedCount || b.submissionsCount - a.submissionsCount);
  },

  async getAchievements(userId: string): Promise<AchievementItem[]> {
    const rows = await analyticsRepository.getAchievementsWithUserUnlocks(userId);
    return rows.map((row) => ({
      id: row.id,
      code: row.code,
      title: row.title,
      description: row.description,
      icon: row.icon,
      unlockedAt: row.userAchievements[0]?.unlockedAt
        ? row.userAchievements[0].unlockedAt.toISOString()
        : null,
    }));
  },

  async getStreakStatus(userId: string): Promise<StreakStatusData> {
    const [meta, activities] = await Promise.all([
      analyticsRepository.getUserStreakMeta(userId),
      analyticsRepository.getUserActivities(userId),
    ]);
    if (!meta) {
      throw new AppError(404, 'NOT_FOUND', 'User not found');
    }

    const activeDates = activities
      .filter((a) => a.submissionsCount > 0 || Boolean((a as { isFreeze?: boolean }).isFreeze))
      .map((a) => a.activityDate);
    const { currentStreak, longestStreak } = computeStreaks(activeDates);

    const frozenDates = activities
      .filter((a) => Boolean((a as { isFreeze?: boolean }).isFreeze))
      .map((a) => toIsoDate(a.activityDate));

    const yesterdayIso = toIsoDate(new Date(Date.now() - 86_400_000));
    const activeIsoSet = new Set(activeDates.map(toIsoDate));
    const canFreezeYesterday = meta.streakFreezes > 0 && !activeIsoSet.has(yesterdayIso);

    return {
      xp: meta.xp,
      streakFreezes: meta.streakFreezes,
      currentStreak,
      longestStreak,
      frozenDates,
      canFreezeYesterday,
    };
  },

  async activateStreakFreeze(userId: string, dateStr?: string): Promise<StreakStatusData> {
    const targetIso = dateStr ?? toIsoDate(new Date(Date.now() - 86_400_000));
    const targetDate = new Date(`${targetIso}T00:00:00.000Z`);

    const outcome = await analyticsRepository.activateFreezeForDate(userId, targetDate);
    if (!outcome.ok) {
      if (outcome.reason === 'NO_FREEZES') {
        throw new AppError(400, 'VALIDATION_ERROR', 'No streak freezes remaining');
      }
      throw new AppError(409, 'CONFLICT', 'This date is already protected or has activity');
    }

    return this.getStreakStatus(userId);
  },
};

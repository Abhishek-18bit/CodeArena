import type { RoleName } from '@codearena/shared-types';
import { AppError } from '../../shared/errors.js';
import { analyticsService } from '../analytics/analytics.service.js';
import { usersRepository } from './users.repository.js';
import type { UpdateProfileInput } from './users.schema.js';

function computeRankTitle(rating: number): string {
  if (rating >= 2200) return 'Grandmaster';
  if (rating >= 1900) return 'Candidate Master';
  if (rating >= 1600) return 'Expert';
  if (rating >= 1400) return 'Specialist';
  if (rating >= 1200) return 'Pupil';
  return 'Newbie';
}

function formatUserProfile(user: {
  id: string;
  email: string;
  name: string;
  bio: string | null;
  avatarUrl: string | null;
  githubUrl?: string | null;
  linkedinUrl?: string | null;
  preferredLanguage?: string | null;
  rating?: number;
  maxRating?: number;
  emailVerified?: boolean;
  emailVerifiedAt: Date | null;
  createdAt: Date;
  userRoles: Array<{ role: { name: string } }>;
}) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    githubUrl: user.githubUrl ?? null,
    linkedinUrl: user.linkedinUrl ?? null,
    preferredLanguage: user.preferredLanguage ?? null,
    rating: user.rating ?? 1200,
    maxRating: user.maxRating ?? 1200,
    emailVerified: user.emailVerified ?? Boolean(user.emailVerifiedAt),
    emailVerifiedAt: user.emailVerifiedAt,
    createdAt: user.createdAt,
    roles: user.userRoles.map((ur) => ur.role.name as RoleName),
  };
}

export const usersService = {
  async getMe(userId: string) {
    const user = await usersRepository.findById(userId);
    if (!user) {
      throw new AppError(404, 'NOT_FOUND', 'User not found');
    }
    return formatUserProfile(user);
  },

  async updateMe(userId: string, input: UpdateProfileInput) {
    const user = await usersRepository.updateById(userId, input);
    return formatUserProfile(user);
  },

  async getPublicProfile(userId: string) {
    const user = await usersRepository.findById(userId);
    if (!user) {
      throw new AppError(404, 'NOT_FOUND', 'User not found');
    }

    return {
      id: user.id,
      name: user.name,
      bio: user.bio,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt,
      roles: user.userRoles.map((ur) => ur.role.name as RoleName),
    };
  },

  async getUserStats(userId: string) {
    const user = await usersRepository.findById(userId);
    if (!user) {
      throw new AppError(404, 'NOT_FOUND', 'User not found');
    }

    const dashboard = await analyticsService.getDashboard(user.id);
    return {
      userId: user.id,
      totalSolved: dashboard.totalSolved,
      easySolved: dashboard.easySolved,
      mediumSolved: dashboard.mediumSolved,
      hardSolved: dashboard.hardSolved,
      totalSubmissions: dashboard.totalSubmissions,
      acceptanceRate: dashboard.acceptanceRate,
      currentStreak: dashboard.currentStreak,
    };
  },

  async getPortfolio(userId: string) {
    const user = await usersRepository.findById(userId);
    if (!user) {
      throw new AppError(404, 'NOT_FOUND', 'User not found');
    }

    const [dashboard, activity, achievements, ratings] = await Promise.all([
      analyticsService.getDashboard(user.id),
      analyticsService.getActivity(user.id, 84),
      analyticsService.getAchievements(user.id),
      usersRepository.getRatingHistory(user.id),
    ]);

    const rating = user.rating ?? 1200;
    const maxRating = user.maxRating ?? 1200;

    return {
      id: user.id,
      name: user.name,
      bio: user.bio,
      avatarUrl: user.avatarUrl,
      githubUrl: user.githubUrl ?? null,
      linkedinUrl: user.linkedinUrl ?? null,
      preferredLanguage: user.preferredLanguage ?? null,
      roles: user.userRoles.map((ur) => ur.role.name as RoleName),
      createdAt: user.createdAt.toISOString(),
      rating,
      maxRating,
      rankTitle: computeRankTitle(rating),
      stats: {
        userId: user.id,
        totalSolved: dashboard.totalSolved,
        easySolved: dashboard.easySolved,
        mediumSolved: dashboard.mediumSolved,
        hardSolved: dashboard.hardSolved,
        totalSubmissions: dashboard.totalSubmissions,
        acceptanceRate: dashboard.acceptanceRate,
        currentStreak: dashboard.currentStreak,
      },
      ratingHistory: ratings.map((r) => ({
        contestId: r.contestId,
        contestTitle: r.contest.title,
        ratingBefore: r.ratingBefore ?? 1200,
        ratingAfter: r.ratingAfter ?? 1200,
        ratingDelta: r.ratingDelta ?? 0,
        endedAt: r.contest.endsAt.toISOString(),
      })),
      activity,
      achievements,
    };
  },
};

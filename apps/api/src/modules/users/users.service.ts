import {
  RoleName,
  type DailyActivityItem,
  type HandleAvailabilityResponse,
  type PublicEducatorMilestone,
  type PublicEducatorSummary,
} from '@codearena/shared-types';
import { HANDLE_REGEX, RESERVED_HANDLES, UUID_REGEX } from '@codearena/validation';
import { Prisma } from '@prisma/client';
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

const HANDLE_COOLDOWN_DAYS = 30;
const HANDLE_COOLDOWN_MS = HANDLE_COOLDOWN_DAYS * 86_400_000;

function formatUserProfile(user: {
  id: string;
  email: string;
  name: string;
  handle?: string | null;
  handleUpdatedAt?: Date | null;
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
    handle: user.handle ?? null,
    handleUpdatedAt: user.handleUpdatedAt ? user.handleUpdatedAt.toISOString() : null,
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

function isEducatorRole(roles: RoleName[]): boolean {
  return roles.some(
    (r) => r === 'TEACHER' || r === 'INSTITUTION_ADMIN' || r === 'PLATFORM_ADMIN',
  );
}

async function buildEducatorSummary(userId: string): Promise<PublicEducatorSummary> {
  const sinceDate = new Date(Date.now() - 83 * 86_400_000);
  const raw = await usersRepository.getEducatorStatsRaw(userId, sinceDate);

  const uniqueStudents = new Set<string>();
  const uniqueProblems = new Map<
    string,
    { difficulty: string; tags: Array<{ name: string; slug: string }> }
  >();
  let totalAssignments = 0;

  const classrooms = raw.classrooms.map((cls) => {
    for (const member of cls.members) {
      uniqueStudents.add(member.studentId);
    }
    totalAssignments += cls.assignments.length;
    for (const assign of cls.assignments) {
      uniqueProblems.set(assign.problem.id, {
        difficulty: assign.problem.difficulty,
        tags: assign.problem.problemTags.map((pt) => pt.tag),
      });
    }
    return {
      id: cls.id,
      name: cls.name,
      section: cls.section,
      description: cls.description,
      studentCount: cls.members.length,
      assignmentCount: cls.assignments.length,
      requiresApproval: cls.requiresApproval,
    };
  });

  let easy = 0;
  let medium = 0;
  let hard = 0;
  const tagCounts = new Map<string, { name: string; slug: string; count: number }>();

  for (const prob of uniqueProblems.values()) {
    if (prob.difficulty === 'EASY') easy += 1;
    else if (prob.difficulty === 'MEDIUM') medium += 1;
    else if (prob.difficulty === 'HARD') hard += 1;

    for (const tag of prob.tags) {
      const prev = tagCounts.get(tag.slug);
      if (prev) prev.count += 1;
      else tagCounts.set(tag.slug, { name: tag.name, slug: tag.slug, count: 1 });
    }
  }

  const totalAssignedUnique = uniqueProblems.size;
  const teachingDomains = Array.from(tagCounts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map((item) => ({
      ...item,
      percent:
        totalAssignedUnique > 0 ? Math.min(100, Math.round((item.count / totalAssignedUnique) * 100)) : 0,
    }));

  const subCounts = await usersRepository.getSubmissionCountsForProblemsAndStudents(
    Array.from(uniqueProblems.keys()),
    Array.from(uniqueStudents),
  );
  const studentAcceptanceRate =
    subCounts.total > 0 ? Math.round((subCounts.accepted / subCounts.total) * 100) : 0;

  const activityMap = new Map<string, number>();
  for (const dt of raw.activityDates) {
    const key = dt.toISOString().slice(0, 10);
    activityMap.set(key, (activityMap.get(key) ?? 0) + 1);
  }
  const educatorActivity: DailyActivityItem[] = Array.from(activityMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({
      date,
      submissionsCount: count,
      acceptedCount: count,
    }));

  const studentsTaught = uniqueStudents.size;
  const educatorMilestones: PublicEducatorMilestone[] = [
    {
      code: 'first-classroom',
      title: 'First Classroom',
      description: 'Launched your first mentoring classroom',
      unlocked: classrooms.length >= 1,
    },
    {
      code: 'ten-students',
      title: '10+ Students Mentored',
      description: 'Approved 10 or more learners across classes',
      unlocked: studentsTaught >= 10,
    },
    {
      code: 'five-assignments',
      title: 'Curriculum Builder',
      description: 'Published 5 or more classroom assignments',
      unlocked: totalAssignments >= 5,
    },
    {
      code: 'code-reviewer',
      title: 'Code Reviewer',
      description: 'Completed student submission code reviews',
      unlocked: raw.reviewsCount >= 1,
    },
    {
      code: 'interview-host',
      title: 'Interview Host',
      description: 'Hosted a live collaborative interview session',
      unlocked: raw.interviewsCount >= 1,
    },
    {
      code: 'notes-publisher',
      title: 'Notes Publisher',
      description: 'Shared study notes or announcements with students',
      unlocked: raw.notesCount + raw.announcementsCount >= 1,
    },
  ];

  return {
    studentsTaught,
    activeClassroomsCount: classrooms.length,
    assignmentsCount: totalAssignments,
    notesCount: raw.notesCount,
    announcementsCount: raw.announcementsCount,
    reviewsCompleted: raw.reviewsCount,
    interviewsHosted: raw.interviewsCount,
    classrooms,
    assignedDifficulty: {
      total: totalAssignedUnique,
      easy,
      medium,
      hard,
    },
    teachingDomains,
    studentAcceptanceRate,
    educatorMilestones,
    educatorActivity,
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

  async checkHandle(
    rawHandle: string,
    currentUserId?: string,
  ): Promise<HandleAvailabilityResponse> {
    const handle = rawHandle.trim().toLowerCase();
    if (!HANDLE_REGEX.test(handle) || UUID_REGEX.test(handle)) {
      return { handle, available: false, reason: 'INVALID_FORMAT' };
    }
    if (RESERVED_HANDLES.has(handle)) {
      return { handle, available: false, reason: 'RESERVED' };
    }

    const existing = await usersRepository.findByHandle(handle);
    if (existing) {
      if (currentUserId && existing.id === currentUserId) {
        return { handle, available: false, reason: 'SAME_AS_CURRENT' };
      }
      return { handle, available: false, reason: 'TAKEN' };
    }

    return { handle, available: true };
  },

  async updateHandle(userId: string, rawHandle: string) {
    const handle = rawHandle.trim().toLowerCase();
    const user = await usersRepository.findById(userId);
    if (!user) {
      throw new AppError(404, 'NOT_FOUND', 'User not found');
    }

    if (user.handle?.toLowerCase() === handle) {
      return formatUserProfile(user);
    }

    if (user.handleUpdatedAt) {
      const nextEligibleMs = user.handleUpdatedAt.getTime() + HANDLE_COOLDOWN_MS;
      const nowMs = Date.now();
      if (nowMs < nextEligibleMs) {
        const remainingDays = Math.ceil((nextEligibleMs - nowMs) / 86_400_000);
        throw new AppError(
          429,
          'RATE_LIMITED',
          `You can change your handle again in ${remainingDays} day${remainingDays === 1 ? '' : 's'}.`,
        );
      }
    }

    try {
      const updated = await usersRepository.updateHandleById(userId, handle, new Date());
      return formatUserProfile(updated);
    } catch (err) {
      const isUniqueViolation =
        (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') ||
        (typeof err === 'object' && err !== null && 'code' in err && err.code === 'P2002');
      if (isUniqueViolation) {
        throw new AppError(409, 'CONFLICT', 'This handle is already taken');
      }
      throw err;
    }
  },

  async getPublicProfile(userId: string) {
    const user = await usersRepository.findById(userId);
    if (!user) {
      throw new AppError(404, 'NOT_FOUND', 'User not found');
    }

    return {
      id: user.id,
      handle: user.handle ?? null,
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

  async getPortfolio(idOrHandle: string) {
    const target = idOrHandle.trim();
    const user = UUID_REGEX.test(target)
      ? await usersRepository.findById(target)
      : await usersRepository.findByHandle(target.toLowerCase());
    if (!user) {
      throw new AppError(404, 'NOT_FOUND', 'User not found');
    }

    const roles = user.userRoles.map((ur) => ur.role.name as RoleName);
    const [dashboard, activity, achievements, ratings, educator] = await Promise.all([
      analyticsService.getDashboard(user.id),
      analyticsService.getActivity(user.id, 84),
      analyticsService.getAchievements(user.id),
      usersRepository.getRatingHistory(user.id),
      isEducatorRole(roles) ? buildEducatorSummary(user.id) : Promise.resolve(undefined),
    ]);

    const rating = user.rating ?? 1200;
    const maxRating = user.maxRating ?? 1200;

    return {
      id: user.id,
      handle: user.handle ?? null,
      name: user.name,
      bio: user.bio,
      avatarUrl: user.avatarUrl,
      githubUrl: user.githubUrl ?? null,
      linkedinUrl: user.linkedinUrl ?? null,
      preferredLanguage: user.preferredLanguage ?? null,
      roles,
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
      ...(educator ? { educator } : {}),
    };
  },
};

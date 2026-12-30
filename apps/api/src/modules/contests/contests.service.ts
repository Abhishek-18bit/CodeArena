import {
  RoleName,
  type ContestDetail,
  type ContestLeaderboardEntry,
  type ContestStatus,
  type ContestSummary,
  type Difficulty,
} from '@codearena/shared-types';
import { AppError } from '../../shared/errors.js';
import { contestsRepository } from './contests.repository.js';
import type { CreateContestInput } from './contests.schema.js';

function getContestStatus(startsAt: Date, endsAt: Date): ContestStatus {
  const now = Date.now();
  if (now < startsAt.getTime()) return 'UPCOMING';
  if (now <= endsAt.getTime()) return 'LIVE';
  return 'ENDED';
}

export const contestsService = {
  async list(page: number, limit: number, userId?: string) {
    const { total, items } = await contestsRepository.list(page, limit, userId);

    const formatted: ContestSummary[] = items.map((c) => ({
      id: c.id,
      title: c.title,
      slug: c.slug,
      startsAt: c.startsAt.toISOString(),
      endsAt: c.endsAt.toISOString(),
      status: getContestStatus(c.startsAt, c.endsAt),
      participantCount: c._count.participants,
      isRegistered: Array.isArray(c.participants) ? c.participants.length > 0 : false,
    }));

    return {
      items: formatted,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  },

  async getById(idOrSlug: string, userId?: string, roles: RoleName[] = []): Promise<ContestDetail> {
    const contest = await contestsRepository.findByIdOrSlug(idOrSlug, userId);
    if (!contest) {
      throw new AppError(404, 'NOT_FOUND', 'Contest not found');
    }

    const status = getContestStatus(contest.startsAt, contest.endsAt);
    const isAdmin = roles.includes(RoleName.PLATFORM_ADMIN);
    const canViewProblems = status !== 'UPCOMING' || isAdmin;

    return {
      id: contest.id,
      title: contest.title,
      slug: contest.slug,
      description: contest.description,
      startsAt: contest.startsAt.toISOString(),
      endsAt: contest.endsAt.toISOString(),
      status,
      penaltyPerWrongMinutes: contest.penaltyPerWrongMinutes,
      participantCount: contest._count.participants,
      isRegistered: Array.isArray(contest.participants) ? contest.participants.length > 0 : false,
      problems: canViewProblems
        ? contest.problems.map((cp) => ({
            problemId: cp.problem.id,
            slug: cp.problem.slug,
            title: cp.problem.title,
            difficulty: cp.problem.difficulty as Difficulty,
            orderIndex: cp.orderIndex,
            points: cp.points,
          }))
        : [],
    };
  },

  async register(idOrSlug: string, userId: string) {
    const contest = await contestsRepository.findByIdOrSlug(idOrSlug, userId);
    if (!contest) {
      throw new AppError(404, 'NOT_FOUND', 'Contest not found');
    }

    if (Date.now() > contest.endsAt.getTime()) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Contest has already ended');
    }

    const existing = await contestsRepository.findRegistration(contest.id, userId);
    if (existing) {
      throw new AppError(409, 'CONFLICT', 'You are already registered for this contest');
    }

    await contestsRepository.registerParticipant(contest.id, userId);
    return { registered: true };
  },

  async leaderboard(idOrSlug: string): Promise<ContestLeaderboardEntry[]> {
    const contest = await contestsRepository.findByIdOrSlug(idOrSlug);
    if (!contest) {
      throw new AppError(404, 'NOT_FOUND', 'Contest not found');
    }

    const rows = await contestsRepository.getLeaderboard(contest.id);
    return rows.map((row, index) => ({
      rank: index + 1,
      userId: row.user.id,
      name: row.user.name,
      score: row.score,
      solvedCount: row.solvedCount,
      penaltyMinutes: row.penaltyMinutes,
    }));
  },

  async create(input: CreateContestInput) {
    if (new Date(input.endsAt) <= new Date(input.startsAt)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'endsAt must be after startsAt');
    }
    return contestsRepository.createContest(input);
  },

  async finalizeRatings(actorId: string, idOrSlug: string) {
    const contest = await contestsRepository.findByIdOrSlug(idOrSlug, actorId);
    if (!contest) {
      throw new AppError(404, 'NOT_FOUND', 'Contest not found');
    }

    if (Date.now() <= contest.endsAt.getTime()) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Cannot finalize ratings before contest ends');
    }

    if (contest.ratingsFinalized) {
      throw new AppError(409, 'CONFLICT', 'Contest ratings have already been finalized');
    }

    const participants = await contestsRepository.getLeaderboard(contest.id);
    const n = participants.length;
    const K = 32;

    const updates = participants.map((p, i) => {
      const ratingBefore = p.user.rating;
      let delta = 0;

      if (n <= 1) {
        delta = p.solvedCount > 0 ? 5 : 0;
      } else {
        let totalExpected = 0;
        let totalActual = 0;
        for (let j = 0; j < n; j += 1) {
          if (i === j) continue;
          const opp = participants[j]!;
          const expected = 1 / (1 + Math.pow(10, (opp.user.rating - ratingBefore) / 400));
          totalExpected += expected;

          if (p.score > opp.score) {
            totalActual += 1;
          } else if (p.score < opp.score) {
            totalActual += 0;
          } else if (p.penaltyMinutes < opp.penaltyMinutes) {
            totalActual += 1;
          } else if (p.penaltyMinutes > opp.penaltyMinutes) {
            totalActual += 0;
          } else {
            totalActual += 0.5;
          }
        }
        delta = Math.round((K * (totalActual - totalExpected)) / (n - 1));
      }

      const ratingAfter = Math.max(100, ratingBefore + delta);
      const newMaxRating = Math.max(p.user.maxRating, ratingAfter);

      return {
        participantId: p.id,
        userId: p.userId,
        ratingBefore,
        ratingAfter,
        ratingDelta: delta,
        newMaxRating,
      };
    });

    await contestsRepository.applyEloRatings(contest.id, updates);

    return {
      finalizedCount: updates.length,
      updates: updates.map((u) => ({
        contestId: contest.id,
        contestTitle: contest.title,
        ratingBefore: u.ratingBefore,
        ratingAfter: u.ratingAfter,
        ratingDelta: u.ratingDelta,
        endedAt: contest.endsAt.toISOString(),
      })),
    };
  },
};

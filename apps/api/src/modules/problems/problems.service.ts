import { RoleName, type Difficulty, type ProblemDetail, type ProblemSummary } from '@codearena/shared-types';
import { AppError } from '../../shared/errors.js';
import { problemsRepository } from './problems.repository.js';
import type { CreateProblemInput, ProblemListQuery, UpdateProblemInput } from './problems.schema.js';

export const problemsService = {
  async list(query: ProblemListQuery, userId?: string) {
    const { total, items } = await problemsRepository.listPublished(query, userId);

    const formatted: ProblemSummary[] = items.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      difficulty: p.difficulty as Difficulty,
      tags: p.problemTags.map((pt) => pt.tag),
      isBookmarked: Array.isArray(p.bookmarks) ? p.bookmarks.length > 0 : false,
    }));

    return {
      items: formatted,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  },

  async getById(idOrSlug: string, userId?: string): Promise<ProblemDetail> {
    const problem = await problemsRepository.findPublishedByIdOrSlug(idOrSlug, userId);
    if (!problem) {
      throw new AppError(404, 'NOT_FOUND', 'Problem not found');
    }

    return {
      id: problem.id,
      slug: problem.slug,
      title: problem.title,
      description: problem.description,
      constraints: problem.constraints,
      difficulty: problem.difficulty as Difficulty,
      timeLimitMs: problem.timeLimitMs,
      memoryLimitKb: problem.memoryLimitKb,
      tags: problem.problemTags.map((pt) => pt.tag),
      isBookmarked: Array.isArray(problem.bookmarks) ? problem.bookmarks.length > 0 : false,
      sampleTestCases: problem.testCases,
      sqlSetupSql: (problem as { sqlSetupSql?: string | null }).sqlSetupSql ?? null,
    };
  },

  async getSampleTestCases(idOrSlug: string) {
    const problem = await problemsRepository.findSampleTestCases(idOrSlug);
    if (!problem) {
      throw new AppError(404, 'NOT_FOUND', 'Problem not found');
    }

    return problem.testCases;
  },

  async bookmark(userId: string, problemId: string) {
    const problem = await problemsRepository.findById(problemId);
    if (!problem) {
      throw new AppError(404, 'NOT_FOUND', 'Problem not found');
    }

    await problemsRepository.addBookmark(userId, problemId);
    return { bookmarked: true };
  },

  async unbookmark(userId: string, problemId: string) {
    await problemsRepository.removeBookmark(userId, problemId);
    return { bookmarked: false };
  },

  async create(input: CreateProblemInput) {
    const created = await problemsRepository.createProblem(input);
    return {
      id: created.id,
      slug: created.slug,
      title: created.title,
      difficulty: created.difficulty as Difficulty,
      isPublished: created.isPublished,
      tags: created.problemTags.map((pt) => pt.tag),
    };
  },

  async update(id: string, input: UpdateProblemInput) {
    const updated = await problemsRepository.updateProblem(id, input);
    if (!updated) {
      throw new AppError(404, 'NOT_FOUND', 'Problem not found');
    }

    return {
      id: updated.id,
      slug: updated.slug,
      title: updated.title,
      difficulty: updated.difficulty as Difficulty,
      isPublished: updated.isPublished,
      tags: updated.problemTags.map((pt) => pt.tag),
    };
  },

  async remove(id: string) {
    const existing = await problemsRepository.findById(id);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Problem not found');
    }

    await problemsRepository.deleteProblem(id);
    return { deleted: true };
  },

  async getEditorial(idOrSlug: string, userId: string, roles: RoleName[]) {
    const data = await problemsRepository.findEditorialWithSolveStatus(idOrSlug, userId);
    if (!data) {
      throw new AppError(404, 'NOT_FOUND', 'Problem not found');
    }

    const isPrivileged =
      roles.includes(RoleName.TEACHER) || roles.includes(RoleName.PLATFORM_ADMIN);
    if (!isPrivileged && !data.hasSolved) {
      throw new AppError(403, 'FORBIDDEN', 'Solve this problem first to unlock the editorial');
    }

    return {
      editorial: data.editorial ?? 'Editorial coming soon for this problem.',
    };
  },

  async getDailyChallenge(userId?: string) {
    const candidates = await problemsRepository.listDailyCandidates(userId);
    if (candidates.length === 0) {
      throw new AppError(404, 'NOT_FOUND', 'No published problems available for Daily Challenge');
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const dayNumber = Math.floor(new Date(`${todayIso}T00:00:00.000Z`).getTime() / 86_400_000);
    const selected = candidates[dayNumber % candidates.length]!;

    let solvedToday = false;
    if (userId) {
      const start = new Date(`${todayIso}T00:00:00.000Z`);
      const end = new Date(start.getTime() + 86_400_000);
      solvedToday = await problemsRepository.hasAcceptedProblemOnDate(userId, selected.id, start, end);
    }

    return {
      date: todayIso,
      bonusXp: 50,
      solvedToday,
      problem: {
        id: selected.id,
        slug: selected.slug,
        title: selected.title,
        difficulty: selected.difficulty as Difficulty,
        tags: selected.problemTags.map((pt) => pt.tag),
        isBookmarked: Array.isArray(selected.bookmarks) ? selected.bookmarks.length > 0 : false,
      },
    };
  },
};

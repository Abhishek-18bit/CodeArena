import type { Difficulty, StudyTrackDetail, StudyTrackSummary } from '@codearena/shared-types';
import { AppError } from '../../shared/errors.js';
import { tracksRepository } from './tracks.repository.js';

export const tracksService = {
  async list(userId?: string): Promise<StudyTrackSummary[]> {
    const [tracks, solvedSet] = await Promise.all([
      tracksRepository.listTracks(),
      userId ? tracksRepository.findSolvedProblemIds(userId) : Promise.resolve(new Set<string>()),
    ]);

    return tracks.map((track) => ({
      id: track.id,
      slug: track.slug,
      title: track.title,
      description: track.description,
      totalProblems: track.problems.length,
      solvedProblems: track.problems.filter((tp) => solvedSet.has(tp.problem.id)).length,
    }));
  },

  async getBySlug(slug: string, userId?: string): Promise<StudyTrackDetail> {
    const [track, solvedSet] = await Promise.all([
      tracksRepository.findBySlug(slug),
      userId ? tracksRepository.findSolvedProblemIds(userId) : Promise.resolve(new Set<string>()),
    ]);

    if (!track) {
      throw new AppError(404, 'NOT_FOUND', 'Study track not found');
    }

    return {
      id: track.id,
      slug: track.slug,
      title: track.title,
      description: track.description,
      totalProblems: track.problems.length,
      solvedProblems: track.problems.filter((tp) => solvedSet.has(tp.problem.id)).length,
      problems: track.problems.map((tp) => ({
        id: tp.problem.id,
        slug: tp.problem.slug,
        title: tp.problem.title,
        difficulty: tp.problem.difficulty as Difficulty,
        tags: tp.problem.problemTags.map((pt) => pt.tag),
        isBookmarked: false,
      })),
    };
  },
};

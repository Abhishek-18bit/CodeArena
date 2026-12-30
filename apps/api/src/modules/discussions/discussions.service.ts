import type { DiscussionItem } from '@codearena/shared-types';
import { discussionsRepository } from './discussions.repository.js';
import type { CreateDiscussionInput } from './discussions.schema.js';

export const discussionsService = {
  async list(problemId: string, userId?: string): Promise<DiscussionItem[]> {
    const rows = await discussionsRepository.listByProblem(problemId, userId);
    return rows.map((row) => ({
      id: row.id,
      problemId: row.problemId,
      authorId: row.user.id,
      authorName: row.user.name,
      title: row.title,
      content: row.content,
      language: row.language,
      upvotes: row.upvotes,
      hasUpvoted: Array.isArray(row.upvoteVotes) ? row.upvoteVotes.length > 0 : false,
      createdAt: row.createdAt.toISOString(),
    }));
  },

  async create(problemId: string, userId: string, input: CreateDiscussionInput): Promise<DiscussionItem> {
    const created = await discussionsRepository.create(problemId, userId, input);
    return {
      id: created.id,
      problemId: created.problemId,
      authorId: created.user.id,
      authorName: created.user.name,
      title: created.title,
      content: created.content,
      language: created.language,
      upvotes: created.upvotes,
      hasUpvoted: false,
      createdAt: created.createdAt.toISOString(),
    };
  },

  toggleUpvote(discussionId: string, userId: string) {
    return discussionsRepository.toggleUpvote(discussionId, userId);
  },
};

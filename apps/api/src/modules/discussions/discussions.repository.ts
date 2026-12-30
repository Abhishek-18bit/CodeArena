import { prisma } from '../../config/database.js';
import type { CreateDiscussionInput } from './discussions.schema.js';

export const discussionsRepository = {
  listByProblem(problemId: string, userId?: string) {
    return prisma.problemDiscussion.findMany({
      where: { problemId },
      orderBy: [{ upvotes: 'desc' }, { createdAt: 'desc' }],
      include: {
        user: { select: { id: true, name: true } },
        upvoteVotes: userId ? { where: { userId }, select: { userId: true } } : false,
      },
    });
  },

  create(problemId: string, userId: string, input: CreateDiscussionInput) {
    return prisma.problemDiscussion.create({
      data: {
        problemId,
        userId,
        title: input.title,
        content: input.content,
        language: input.language,
      },
      include: {
        user: { select: { id: true, name: true } },
      },
    });
  },

  async toggleUpvote(discussionId: string, userId: string) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.discussionUpvote.findUnique({
        where: { discussionId_userId: { discussionId, userId } },
      });

      if (existing) {
        await tx.discussionUpvote.delete({
          where: { discussionId_userId: { discussionId, userId } },
        });
        const updated = await tx.problemDiscussion.update({
          where: { id: discussionId },
          data: { upvotes: { decrement: 1 } },
          select: { upvotes: true },
        });
        return { upvotes: updated.upvotes, hasUpvoted: false };
      }

      await tx.discussionUpvote.create({ data: { discussionId, userId } });
      const updated = await tx.problemDiscussion.update({
        where: { id: discussionId },
        data: { upvotes: { increment: 1 } },
        select: { upvotes: true },
      });
      return { upvotes: updated.upvotes, hasUpvoted: true };
    });
  },
};

import { DuelStatus } from '@prisma/client';
import { prisma } from '../../config/database.js';

export const duelsRepository = {
  listOpen() {
    return prisma.duel.findMany({
      where: { status: { in: [DuelStatus.WAITING, DuelStatus.LIVE] } },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: {
        problem: { select: { title: true } },
      },
    });
  },

  findById(id: string) {
    return prisma.duel.findUnique({
      where: { id },
      include: {
        problem: { select: { title: true } },
      },
    });
  },

  create(problemId: string, creatorId: string) {
    return prisma.duel.create({
      data: {
        problemId,
        creatorId,
        status: DuelStatus.WAITING,
      },
      include: {
        problem: { select: { title: true } },
      },
    });
  },

  join(id: string, opponentId: string) {
    return prisma.duel.update({
      where: { id },
      data: {
        opponentId,
        status: DuelStatus.LIVE,
        startedAt: new Date(),
      },
      include: {
        problem: { select: { title: true } },
      },
    });
  },
};

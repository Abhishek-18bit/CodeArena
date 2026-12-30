import type { DuelRoom } from '@codearena/shared-types';
import { DuelStatus } from '@prisma/client';
import { AppError } from '../../shared/errors.js';
import { getSocketServer } from '../../sockets/socket.js';
import { duelsRepository } from './duels.repository.js';

function formatDuel(duel: {
  id: string;
  problemId: string;
  creatorId: string;
  opponentId: string | null;
  winnerId: string | null;
  status: DuelStatus;
  createdAt: Date;
  problem: { title: string };
}): DuelRoom {
  return {
    id: duel.id,
    problemId: duel.problemId,
    problemTitle: duel.problem.title,
    creatorId: duel.creatorId,
    opponentId: duel.opponentId,
    winnerId: duel.winnerId,
    status: duel.status,
    createdAt: duel.createdAt.toISOString(),
  };
}

export const duelsService = {
  async list(): Promise<DuelRoom[]> {
    const rows = await duelsRepository.listOpen();
    return rows.map(formatDuel);
  },

  async create(problemId: string, creatorId: string): Promise<DuelRoom> {
    const created = await duelsRepository.create(problemId, creatorId);
    return formatDuel(created);
  },

  async join(duelId: string, userId: string): Promise<DuelRoom> {
    const duel = await duelsRepository.findById(duelId);
    if (!duel) {
      throw new AppError(404, 'NOT_FOUND', 'Duel room not found');
    }
    if (duel.status !== DuelStatus.WAITING) {
      throw new AppError(409, 'CONFLICT', 'Duel room is already full or completed');
    }
    if (duel.creatorId === userId) {
      throw new AppError(400, 'VALIDATION_ERROR', 'You cannot join your own duel');
    }

    const updated = await duelsRepository.join(duelId, userId);
    const formatted = formatDuel(updated);
    getSocketServer()?.to(`duel:${duelId}`).emit('duel:joined', formatted);
    return formatted;
  },
};

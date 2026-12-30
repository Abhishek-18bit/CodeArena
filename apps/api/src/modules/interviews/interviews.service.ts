import crypto from 'node:crypto';
import type { InterviewRoomData, Language } from '@codearena/shared-types';
import { AppError } from '../../shared/errors.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { interviewsRepository } from './interviews.repository.js';
import type { CreateInterviewRoomInput, UpdateInterviewRoomInput } from './interviews.schema.js';

function generateRoomCode(): string {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

function defaultSnippet(language: string): string {
  if (language === 'python') return 'def solve():\n    pass\n';
  if (language === 'javascript' || language === 'typescript') return '// Live interview session\n';
  if (language === 'go') return 'package main\n\nfunc main() {\n\n}\n';
  if (language === 'rust') return 'fn main() {\n\n}\n';
  return '#include <iostream>\nusing namespace std;\n\nint main() {\n    return 0;\n}\n';
}

function formatRoom(
  room: {
    id: string;
    code: string;
    title: string;
    hostId: string;
    host: { id: string; name: string };
    problemId: string | null;
    language: string;
    sourceCode: string;
    notes: string;
    status: string;
    createdAt: Date;
    endedAt: Date | null;
  },
  viewerId: string,
): InterviewRoomData {
  const isHost = room.hostId === viewerId;
  return {
    id: room.id,
    code: room.code,
    title: room.title,
    hostId: room.hostId,
    hostName: room.host.name,
    problemId: room.problemId,
    language: room.language as Language,
    sourceCode: room.sourceCode,
    ...(isHost ? { notes: room.notes } : {}),
    isHost,
    status: room.status,
    createdAt: room.createdAt.toISOString(),
    endedAt: room.endedAt ? room.endedAt.toISOString() : null,
  };
}

export const interviewsService = {
  async listMine(userId: string) {
    const rooms = await interviewsRepository.listByHost(userId);
    return rooms.map((r) => formatRoom(r, userId));
  },

  async create(userId: string, input: CreateInterviewRoomInput) {
    const code = generateRoomCode();
    const room = await interviewsRepository.createRoom({
      code,
      title: input.title,
      hostId: userId,
      problemId: input.problemId ?? null,
      language: input.language,
      sourceCode: defaultSnippet(input.language),
    });

    await recordAuditLog({
      actorId: userId,
      action: 'interview.room_created',
      entityType: 'interview_room',
      entityId: room.id,
      metadata: { code: room.code, title: room.title },
    });

    return formatRoom(room, userId);
  },

  async getByCode(userId: string, code: string) {
    const room = await interviewsRepository.findByCode(code);
    if (!room) {
      throw new AppError(404, 'NOT_FOUND', 'Interview room not found');
    }
    return formatRoom(room, userId);
  },

  async update(userId: string, code: string, input: UpdateInterviewRoomInput) {
    const room = await interviewsRepository.findByCode(code);
    if (!room) {
      throw new AppError(404, 'NOT_FOUND', 'Interview room not found');
    }
    if (room.status !== 'ACTIVE') {
      throw new AppError(400, 'VALIDATION_ERROR', 'Interview session has ended');
    }
    if (input.notes !== undefined && room.hostId !== userId) {
      throw new AppError(403, 'FORBIDDEN', 'Only the interviewer host can update private notes');
    }

    const updated = await interviewsRepository.updateByCode(code, {
      ...(input.language !== undefined ? { language: input.language } : {}),
      ...(input.sourceCode !== undefined ? { sourceCode: input.sourceCode } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
    });

    return formatRoom(updated, userId);
  },

  async end(userId: string, code: string) {
    const room = await interviewsRepository.findByCode(code);
    if (!room) {
      throw new AppError(404, 'NOT_FOUND', 'Interview room not found');
    }
    if (room.hostId !== userId) {
      throw new AppError(403, 'FORBIDDEN', 'Only the interviewer host can end the session');
    }

    const updated = await interviewsRepository.endByCode(code);
    return formatRoom(updated, userId);
  },
};

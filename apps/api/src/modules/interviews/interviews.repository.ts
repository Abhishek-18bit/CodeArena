import { prisma } from '../../config/database.js';

export const interviewsRepository = {
  createRoom(data: {
    code: string;
    title: string;
    hostId: string;
    problemId?: string | null;
    language: string;
    sourceCode: string;
  }) {
    return prisma.interviewRoom.create({
      data: {
        code: data.code,
        title: data.title,
        hostId: data.hostId,
        problemId: data.problemId ?? null,
        language: data.language,
        sourceCode: data.sourceCode,
      },
      include: {
        host: { select: { id: true, name: true } },
      },
    });
  },

  findByCode(code: string) {
    return prisma.interviewRoom.findUnique({
      where: { code: code.toUpperCase() },
      include: {
        host: { select: { id: true, name: true } },
      },
    });
  },

  listByHost(hostId: string) {
    return prisma.interviewRoom.findMany({
      where: { hostId },
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: {
        host: { select: { id: true, name: true } },
      },
    });
  },

  updateByCode(
    code: string,
    data: { language?: string; sourceCode?: string; notes?: string },
  ) {
    return prisma.interviewRoom.update({
      where: { code: code.toUpperCase() },
      data,
      include: {
        host: { select: { id: true, name: true } },
      },
    });
  },

  endByCode(code: string) {
    return prisma.interviewRoom.update({
      where: { code: code.toUpperCase() },
      data: { status: 'ENDED', endedAt: new Date() },
      include: {
        host: { select: { id: true, name: true } },
      },
    });
  },
};

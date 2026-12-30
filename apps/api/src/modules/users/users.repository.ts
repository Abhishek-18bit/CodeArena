import { prisma } from '../../config/database.js';
import type { UpdateProfileInput } from './users.schema.js';

export const usersRepository = {
  findById(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      include: {
        userRoles: {
          include: { role: true },
        },
      },
    });
  },

  updateById(userId: string, data: UpdateProfileInput) {
    return prisma.user.update({
      where: { id: userId },
      data,
      include: {
        userRoles: {
          include: { role: true },
        },
      },
    });
  },

  getRatingHistory(userId: string) {
    return prisma.contestParticipant.findMany({
      where: {
        userId,
        ratingAfter: { not: null },
      },
      orderBy: { contest: { endsAt: 'asc' } },
      include: {
        contest: {
          select: { id: true, title: true, endsAt: true },
        },
      },
    });
  },
};

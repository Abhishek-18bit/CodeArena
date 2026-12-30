import { prisma } from '../../config/database.js';

export const notificationsRepository = {
  async listByUser(userId: string, page: number, limit: number) {
    const where = { userId };
    const skip = (page - 1) * limit;

    const [total, items] = await Promise.all([
      prisma.notification.count({ where }),
      prisma.notification.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return { total, items };
  },

  markAsRead(id: string, userId: string) {
    return prisma.notification.updateMany({
      where: { id, userId, readAt: null },
      data: { readAt: new Date() },
    });
  },
};

import { notificationsRepository } from './notifications.repository.js';

export const notificationsService = {
  async list(userId: string, page: number, limit: number) {
    const { total, items } = await notificationsRepository.listByUser(userId, page, limit);

    return {
      items: items.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        body: n.body,
        readAt: n.readAt ? n.readAt.toISOString() : null,
        createdAt: n.createdAt.toISOString(),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  },

  async markRead(userId: string, notificationId: string) {
    await notificationsRepository.markAsRead(notificationId, userId);
    return { read: true };
  },
};

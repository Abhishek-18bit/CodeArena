import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../shared/response.js';
import { notificationIdParamSchema, paginationQuerySchema } from './notifications.schema.js';
import { notificationsService } from './notifications.service.js';

export const notificationsController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const { page, limit } = paginationQuerySchema.parse(req.query);
      const result = await notificationsService.list(req.user!.userId, page, limit);
      return sendSuccess(res, 200, 'Notifications fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async markRead(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = notificationIdParamSchema.parse(req.params);
      const result = await notificationsService.markRead(req.user!.userId, id);
      return sendSuccess(res, 200, 'Notification marked as read', result);
    } catch (err) {
      next(err);
    }
  },
};

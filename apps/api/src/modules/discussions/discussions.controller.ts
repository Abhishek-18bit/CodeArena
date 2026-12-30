import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../shared/response.js';
import { discussionIdParamSchema } from './discussions.schema.js';
import { discussionsService } from './discussions.service.js';

export const discussionsController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = discussionIdParamSchema.parse(req.params);
      const result = await discussionsService.list(id, req.user?.userId);
      return sendSuccess(res, 200, 'Discussions fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = discussionIdParamSchema.parse(req.params);
      const result = await discussionsService.create(id, req.user!.userId, req.body);
      return sendSuccess(res, 201, 'Discussion posted', result);
    } catch (err) {
      next(err);
    }
  },

  async upvote(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = discussionIdParamSchema.parse(req.params);
      const result = await discussionsService.toggleUpvote(id, req.user!.userId);
      return sendSuccess(res, 200, 'Upvote updated', result);
    } catch (err) {
      next(err);
    }
  },
};

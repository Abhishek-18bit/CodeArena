import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../shared/response.js';
import { duelIdParamSchema } from './duels.schema.js';
import { duelsService } from './duels.service.js';

export const duelsController = {
  async list(_req: Request, res: Response, next: NextFunction) {
    try {
      const result = await duelsService.list();
      return sendSuccess(res, 200, 'Duels fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await duelsService.create(req.body.problemId, req.user!.userId);
      return sendSuccess(res, 201, 'Duel room created', result);
    } catch (err) {
      next(err);
    }
  },

  async join(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = duelIdParamSchema.parse(req.params);
      const result = await duelsService.join(id, req.user!.userId);
      return sendSuccess(res, 200, 'Joined duel room', result);
    } catch (err) {
      next(err);
    }
  },
};

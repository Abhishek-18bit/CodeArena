import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../shared/response.js';
import { trackSlugParamSchema } from './tracks.schema.js';
import { tracksService } from './tracks.service.js';

export const tracksController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await tracksService.list(req.user?.userId);
      return sendSuccess(res, 200, 'Study tracks fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async getBySlug(req: Request, res: Response, next: NextFunction) {
    try {
      const { slug } = trackSlugParamSchema.parse(req.params);
      const result = await tracksService.getBySlug(slug, req.user?.userId);
      return sendSuccess(res, 200, 'Study track fetched', result);
    } catch (err) {
      next(err);
    }
  },
};

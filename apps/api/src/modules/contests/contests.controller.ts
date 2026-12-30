import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../shared/response.js';
import { contestIdOrSlugParamSchema, paginationQuerySchema } from './contests.schema.js';
import { contestsService } from './contests.service.js';

export const contestsController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const { page, limit } = paginationQuerySchema.parse(req.query);
      const result = await contestsService.list(page, limit, req.user?.userId);
      return sendSuccess(res, 200, 'Contests fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = contestIdOrSlugParamSchema.parse(req.params);
      const result = await contestsService.getById(id, req.user?.userId, req.user?.roles);
      return sendSuccess(res, 200, 'Contest fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = contestIdOrSlugParamSchema.parse(req.params);
      const result = await contestsService.register(id, req.user!.userId);
      return sendSuccess(res, 201, 'Registered for contest', result);
    } catch (err) {
      next(err);
    }
  },

  async leaderboard(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = contestIdOrSlugParamSchema.parse(req.params);
      const result = await contestsService.leaderboard(id);
      return sendSuccess(res, 200, 'Contest leaderboard fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await contestsService.create(req.body);
      return sendSuccess(res, 201, 'Contest created', result);
    } catch (err) {
      next(err);
    }
  },

  async finalizeRatings(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = contestIdOrSlugParamSchema.parse(req.params);
      const result = await contestsService.finalizeRatings(req.user!.userId, id);
      return sendSuccess(res, 200, 'Contest ELO ratings finalized', result);
    } catch (err) {
      next(err);
    }
  },
};

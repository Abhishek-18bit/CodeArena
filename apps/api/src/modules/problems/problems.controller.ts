import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../shared/response.js';
import { problemIdOrSlugParamSchema, problemListQuerySchema } from './problems.schema.js';
import { problemsService } from './problems.service.js';

export const problemsController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const query = problemListQuerySchema.parse(req.query);
      const result = await problemsService.list(query, req.user?.userId);
      return sendSuccess(res, 200, 'Problems fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async daily(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await problemsService.getDailyChallenge(req.user?.userId);
      return sendSuccess(res, 200, 'Daily challenge fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = problemIdOrSlugParamSchema.parse(req.params);
      const result = await problemsService.getById(id, req.user?.userId);
      return sendSuccess(res, 200, 'Problem fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async getSampleTestCases(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = problemIdOrSlugParamSchema.parse(req.params);
      const result = await problemsService.getSampleTestCases(id);
      return sendSuccess(res, 200, 'Sample test cases fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async bookmark(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = problemIdOrSlugParamSchema.parse(req.params);
      const result = await problemsService.bookmark(req.user!.userId, id);
      return sendSuccess(res, 200, 'Problem bookmarked', result);
    } catch (err) {
      next(err);
    }
  },

  async unbookmark(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = problemIdOrSlugParamSchema.parse(req.params);
      const result = await problemsService.unbookmark(req.user!.userId, id);
      return sendSuccess(res, 200, 'Bookmark removed', result);
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await problemsService.create(req.body);
      return sendSuccess(res, 201, 'Problem created', result);
    } catch (err) {
      next(err);
    }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = problemIdOrSlugParamSchema.parse(req.params);
      const result = await problemsService.update(id, req.body);
      return sendSuccess(res, 200, 'Problem updated', result);
    } catch (err) {
      next(err);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = problemIdOrSlugParamSchema.parse(req.params);
      const result = await problemsService.remove(id);
      return sendSuccess(res, 200, 'Problem deleted', result);
    } catch (err) {
      next(err);
    }
  },

  async getEditorial(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = problemIdOrSlugParamSchema.parse(req.params);
      const result = await problemsService.getEditorial(
        id,
        req.user!.userId,
        req.user!.roles,
      );
      return sendSuccess(res, 200, 'Editorial fetched', result);
    } catch (err) {
      next(err);
    }
  },
};

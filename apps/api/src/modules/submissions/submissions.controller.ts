import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../shared/response.js';
import { submissionIdParamSchema, submissionListQuerySchema } from './submissions.schema.js';
import { submissionsService } from './submissions.service.js';

export const submissionsController = {
  async run(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await submissionsService.run(req.user!.userId, req.body);
      return sendSuccess(res, 202, 'Run queued', result);
    } catch (err) {
      next(err);
    }
  },

  async submit(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await submissionsService.submit(req.user!.userId, req.body);
      return sendSuccess(res, 202, 'Submission created', result);
    } catch (err) {
      next(err);
    }
  },

  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const query = submissionListQuerySchema.parse(req.query);
      const result = await submissionsService.list(req.user!.userId, query);
      return sendSuccess(res, 200, 'Submissions fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = submissionIdParamSchema.parse(req.params);
      const result = await submissionsService.getById(req.user!.userId, id);
      return sendSuccess(res, 200, 'Submission fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async getResults(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = submissionIdParamSchema.parse(req.params);
      const result = await submissionsService.getResults(req.user!.userId, id);
      return sendSuccess(res, 200, 'Submission results fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async getBenchmarks(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = submissionIdParamSchema.parse(req.params);
      const result = await submissionsService.getBenchmarks(req.user!.userId, id);
      return sendSuccess(res, 200, 'Submission benchmarks fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async listReviews(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = submissionIdParamSchema.parse(req.params);
      const result = await submissionsService.listReviews(
        req.user!.userId,
        req.user!.roles,
        id,
      );
      return sendSuccess(res, 200, 'Reviews fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async addReview(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = submissionIdParamSchema.parse(req.params);
      const result = await submissionsService.addReview(req.user!.userId, id, req.body.comment);
      return sendSuccess(res, 201, 'Review added', result);
    } catch (err) {
      next(err);
    }
  },
};

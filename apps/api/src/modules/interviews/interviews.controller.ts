import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../shared/response.js';
import { interviewCodeParamSchema } from './interviews.schema.js';
import { interviewsService } from './interviews.service.js';

export const interviewsController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const rooms = await interviewsService.listMine(req.user!.userId);
      return sendSuccess(res, 200, 'Interview rooms retrieved', rooms);
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const room = await interviewsService.create(req.user!.userId, req.body);
      return sendSuccess(res, 201, 'Interview room created', room);
    } catch (err) {
      next(err);
    }
  },

  async getByCode(req: Request, res: Response, next: NextFunction) {
    try {
      const { code } = interviewCodeParamSchema.parse(req.params);
      const room = await interviewsService.getByCode(req.user!.userId, code);
      return sendSuccess(res, 200, 'Interview room retrieved', room);
    } catch (err) {
      next(err);
    }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const { code } = interviewCodeParamSchema.parse(req.params);
      const room = await interviewsService.update(req.user!.userId, code, req.body);
      return sendSuccess(res, 200, 'Interview room updated', room);
    } catch (err) {
      next(err);
    }
  },

  async end(req: Request, res: Response, next: NextFunction) {
    try {
      const { code } = interviewCodeParamSchema.parse(req.params);
      const room = await interviewsService.end(req.user!.userId, code);
      return sendSuccess(res, 200, 'Interview room ended', room);
    } catch (err) {
      next(err);
    }
  },
};

import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../shared/response.js';
import {
  handleQuerySchema,
  portfolioParamSchema,
  userIdParamSchema,
} from './users.schema.js';
import { usersService } from './users.service.js';

export const usersController = {
  async getMe(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await usersService.getMe(req.user!.userId);
      return sendSuccess(res, 200, 'Profile fetched', user);
    } catch (err) {
      next(err);
    }
  },

  async updateMe(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await usersService.updateMe(req.user!.userId, req.body);
      return sendSuccess(res, 200, 'Profile updated', user);
    } catch (err) {
      next(err);
    }
  },

  async checkHandle(req: Request, res: Response, next: NextFunction) {
    try {
      const { handle } = handleQuerySchema.parse(req.query);
      const result = await usersService.checkHandle(handle, req.user?.userId);
      return sendSuccess(res, 200, 'Handle availability checked', result);
    } catch (err) {
      next(err);
    }
  },

  async updateHandle(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await usersService.updateHandle(req.user!.userId, req.body.handle);
      return sendSuccess(res, 200, 'Handle updated', user);
    } catch (err) {
      next(err);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = userIdParamSchema.parse(req.params);
      const user = await usersService.getPublicProfile(id);
      return sendSuccess(res, 200, 'User profile fetched', user);
    } catch (err) {
      next(err);
    }
  },

  async getStats(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = userIdParamSchema.parse(req.params);
      const stats = await usersService.getUserStats(id);
      return sendSuccess(res, 200, 'User stats fetched', stats);
    } catch (err) {
      next(err);
    }
  },

  async getPortfolio(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = portfolioParamSchema.parse(req.params);
      const portfolio = await usersService.getPortfolio(id);
      return sendSuccess(res, 200, 'User portfolio fetched', portfolio);
    } catch (err) {
      next(err);
    }
  },
};

import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../shared/response.js';
import { activityQuerySchema } from './analytics.schema.js';
import { analyticsService } from './analytics.service.js';

export const analyticsController = {
  async dashboard(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await analyticsService.getDashboard(req.user!.userId);
      return sendSuccess(res, 200, 'Dashboard analytics fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async activity(req: Request, res: Response, next: NextFunction) {
    try {
      const { days } = activityQuerySchema.parse(req.query);
      const result = await analyticsService.getActivity(req.user!.userId, days);
      return sendSuccess(res, 200, 'Activity fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async topics(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await analyticsService.getTopics(req.user!.userId);
      return sendSuccess(res, 200, 'Topic analytics fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async achievements(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await analyticsService.getAchievements(req.user!.userId);
      return sendSuccess(res, 200, 'Achievements fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async streakStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await analyticsService.getStreakStatus(req.user!.userId);
      return sendSuccess(res, 200, 'Streak status fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async useStreakFreeze(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await analyticsService.activateStreakFreeze(req.user!.userId, req.body?.date);
      return sendSuccess(res, 200, 'Streak freeze activated', result);
    } catch (err) {
      next(err);
    }
  },
};

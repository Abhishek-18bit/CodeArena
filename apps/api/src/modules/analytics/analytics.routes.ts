import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validateBody } from '../../middleware/validate.js';
import { streakFreezeSchema } from '@codearena/validation';
import { analyticsController } from './analytics.controller.js';

export const analyticsRouter: Router = Router();

analyticsRouter.get('/dashboard', authenticate, analyticsController.dashboard);
analyticsRouter.get('/activity', authenticate, analyticsController.activity);
analyticsRouter.get('/topics', authenticate, analyticsController.topics);
analyticsRouter.get('/achievements', authenticate, analyticsController.achievements);
analyticsRouter.get('/streak-status', authenticate, analyticsController.streakStatus);
analyticsRouter.post(
  '/streak-freeze',
  authenticate,
  validateBody(streakFreezeSchema),
  analyticsController.useStreakFreeze,
);

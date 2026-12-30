import { RoleName } from '@codearena/shared-types';
import { Router } from 'express';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validateBody } from '../../middleware/validate.js';
import { contestsController } from './contests.controller.js';
import { createContestSchema } from './contests.schema.js';

export const contestsRouter: Router = Router();

contestsRouter.get('/', optionalAuthenticate, contestsController.list);
contestsRouter.get('/:id', optionalAuthenticate, contestsController.getById);
contestsRouter.post('/:id/register', authenticate, contestsController.register);
contestsRouter.get('/:id/leaderboard', optionalAuthenticate, contestsController.leaderboard);
contestsRouter.post(
  '/',
  authenticate,
  authorize(RoleName.TEACHER, RoleName.PLATFORM_ADMIN),
  validateBody(createContestSchema),
  contestsController.create,
);
contestsRouter.post(
  '/:id/finalize-ratings',
  authenticate,
  authorize(RoleName.TEACHER, RoleName.PLATFORM_ADMIN),
  contestsController.finalizeRatings,
);

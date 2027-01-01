import { Router } from 'express';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { createRateLimiter } from '../../middleware/rateLimit.js';
import { validateBody } from '../../middleware/validate.js';
import { usersController } from './users.controller.js';
import { updateHandleSchema, updateProfileSchema } from './users.schema.js';

export const usersRouter: Router = Router();

const handleCheckRateLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
});

usersRouter.get('/me', authenticate, usersController.getMe);
usersRouter.patch('/me', authenticate, validateBody(updateProfileSchema), usersController.updateMe);
usersRouter.get(
  '/check-handle',
  handleCheckRateLimiter,
  optionalAuthenticate,
  usersController.checkHandle,
);
usersRouter.patch(
  '/me/handle',
  authenticate,
  validateBody(updateHandleSchema),
  usersController.updateHandle,
);
usersRouter.get('/:id/portfolio', usersController.getPortfolio);
usersRouter.get('/:id', authenticate, usersController.getById);
usersRouter.get('/:id/stats', authenticate, usersController.getStats);

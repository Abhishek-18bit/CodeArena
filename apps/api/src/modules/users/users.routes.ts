import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validateBody } from '../../middleware/validate.js';
import { usersController } from './users.controller.js';
import { updateProfileSchema } from './users.schema.js';

export const usersRouter: Router = Router();

usersRouter.get('/me', authenticate, usersController.getMe);
usersRouter.patch('/me', authenticate, validateBody(updateProfileSchema), usersController.updateMe);
usersRouter.get('/:id/portfolio', usersController.getPortfolio);
usersRouter.get('/:id', authenticate, usersController.getById);
usersRouter.get('/:id/stats', authenticate, usersController.getStats);

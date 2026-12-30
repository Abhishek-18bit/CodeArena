import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validateBody } from '../../middleware/validate.js';
import { duelsController } from './duels.controller.js';
import { createDuelSchema } from './duels.schema.js';

export const duelsRouter: Router = Router();

duelsRouter.get('/', authenticate, duelsController.list);
duelsRouter.post('/', authenticate, validateBody(createDuelSchema), duelsController.create);
duelsRouter.post('/:id/join', authenticate, duelsController.join);

import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { discussionsController } from './discussions.controller.js';

export const discussionsRouter: Router = Router();

discussionsRouter.post('/:id/upvote', authenticate, discussionsController.upvote);

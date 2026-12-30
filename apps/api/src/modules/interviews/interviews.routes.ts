import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validateBody } from '../../middleware/validate.js';
import { interviewsController } from './interviews.controller.js';
import { createInterviewRoomSchema, updateInterviewRoomSchema } from './interviews.schema.js';

export const interviewsRouter: Router = Router();

interviewsRouter.get('/', authenticate, interviewsController.list);
interviewsRouter.post(
  '/',
  authenticate,
  validateBody(createInterviewRoomSchema),
  interviewsController.create,
);
interviewsRouter.get('/:code', authenticate, interviewsController.getByCode);
interviewsRouter.patch(
  '/:code',
  authenticate,
  validateBody(updateInterviewRoomSchema),
  interviewsController.update,
);
interviewsRouter.post('/:code/end', authenticate, interviewsController.end);

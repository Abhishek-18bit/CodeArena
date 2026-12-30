import { RoleName } from '@codearena/shared-types';
import { Router } from 'express';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { blockDuringActiveAssessment } from '../../middleware/examGuard.js';
import { validateBody } from '../../middleware/validate.js';
import { discussionsController } from '../discussions/discussions.controller.js';
import { createDiscussionSchema } from '../discussions/discussions.schema.js';
import { problemsController } from './problems.controller.js';
import { createProblemSchema, updateProblemSchema } from './problems.schema.js';

export const problemsRouter: Router = Router();

problemsRouter.get('/', optionalAuthenticate, problemsController.list);
problemsRouter.get('/daily', optionalAuthenticate, problemsController.daily);
problemsRouter.get('/:id', optionalAuthenticate, problemsController.getById);
problemsRouter.get('/:id/test-cases/sample', optionalAuthenticate, problemsController.getSampleTestCases);
problemsRouter.get('/:id/editorial', authenticate, problemsController.getEditorial);

problemsRouter.post('/:id/bookmark', authenticate, problemsController.bookmark);
problemsRouter.delete('/:id/bookmark', authenticate, problemsController.unbookmark);

problemsRouter.get(
  '/:id/discussions',
  optionalAuthenticate,
  blockDuringActiveAssessment('Discussions'),
  discussionsController.list,
);
problemsRouter.post(
  '/:id/discussions',
  authenticate,
  blockDuringActiveAssessment('Discussions'),
  validateBody(createDiscussionSchema),
  discussionsController.create,
);

problemsRouter.post(
  '/',
  authenticate,
  authorize(RoleName.TEACHER, RoleName.PLATFORM_ADMIN),
  validateBody(createProblemSchema),
  problemsController.create,
);
problemsRouter.patch(
  '/:id',
  authenticate,
  authorize(RoleName.TEACHER, RoleName.PLATFORM_ADMIN),
  validateBody(updateProblemSchema),
  problemsController.update,
);
problemsRouter.delete(
  '/:id',
  authenticate,
  authorize(RoleName.PLATFORM_ADMIN),
  problemsController.remove,
);

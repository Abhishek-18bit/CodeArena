import { RoleName } from '@codearena/shared-types';
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { createRateLimiter } from '../../middleware/rateLimit.js';
import { validateBody } from '../../middleware/validate.js';
import { submissionsController } from './submissions.controller.js';
import { runCodeSchema, submissionReviewSchema, submitCodeSchema } from './submissions.schema.js';

export const submissionsRouter: Router = Router();

const submissionRateLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 15,
});

submissionsRouter.post(
  '/run',
  authenticate,
  submissionRateLimiter,
  validateBody(runCodeSchema),
  submissionsController.run,
);
submissionsRouter.post(
  '/',
  authenticate,
  submissionRateLimiter,
  validateBody(submitCodeSchema),
  submissionsController.submit,
);
submissionsRouter.get('/', authenticate, submissionsController.list);
submissionsRouter.get('/:id', authenticate, submissionsController.getById);
submissionsRouter.get('/:id/results', authenticate, submissionsController.getResults);
submissionsRouter.get('/:id/benchmarks', authenticate, submissionsController.getBenchmarks);
submissionsRouter.get('/:id/reviews', authenticate, submissionsController.listReviews);
submissionsRouter.post(
  '/:id/reviews',
  authenticate,
  authorize(RoleName.TEACHER, RoleName.INSTITUTION_ADMIN, RoleName.PLATFORM_ADMIN),
  validateBody(submissionReviewSchema),
  submissionsController.addReview,
);

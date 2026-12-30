import { RoleName } from '@codearena/shared-types';
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validateBody } from '../../middleware/validate.js';
import { assessmentsController } from './assessments.controller.js';
import {
  answerMcqSchema,
  bulkInviteSchema,
  codeSnapshotSchema,
  createAssessmentSchema,
  createMcqSchema,
  integrityEventSchema,
  inviteCandidateSchema,
  startAssessmentSchema,
} from './assessments.schema.js';

export const assessmentsRouter: Router = Router();

assessmentsRouter.get(
  '/',
  authenticate,
  authorize(RoleName.RECRUITER, RoleName.INSTITUTION_ADMIN, RoleName.PLATFORM_ADMIN),
  assessmentsController.list,
);
assessmentsRouter.post(
  '/',
  authenticate,
  authorize(RoleName.RECRUITER, RoleName.INSTITUTION_ADMIN, RoleName.PLATFORM_ADMIN),
  validateBody(createAssessmentSchema),
  assessmentsController.create,
);
assessmentsRouter.get('/:id', authenticate, assessmentsController.getById);
assessmentsRouter.post(
  '/:id/invite',
  authenticate,
  authorize(RoleName.RECRUITER, RoleName.INSTITUTION_ADMIN, RoleName.PLATFORM_ADMIN),
  validateBody(inviteCandidateSchema),
  assessmentsController.invite,
);
assessmentsRouter.post(
  '/:id/start',
  authenticate,
  validateBody(startAssessmentSchema),
  assessmentsController.start,
);
assessmentsRouter.post('/:id/submit', authenticate, assessmentsController.submit);
assessmentsRouter.post(
  '/:id/events',
  authenticate,
  validateBody(integrityEventSchema),
  assessmentsController.logEvent,
);
assessmentsRouter.get(
  '/:id/reports',
  authenticate,
  authorize(RoleName.RECRUITER, RoleName.INSTITUTION_ADMIN, RoleName.PLATFORM_ADMIN),
  assessmentsController.reports,
);
assessmentsRouter.post(
  '/:id/invite-bulk',
  authenticate,
  authorize(RoleName.RECRUITER, RoleName.INSTITUTION_ADMIN, RoleName.PLATFORM_ADMIN),
  validateBody(bulkInviteSchema),
  assessmentsController.inviteBulk,
);
assessmentsRouter.post(
  '/:id/snapshots',
  authenticate,
  validateBody(codeSnapshotSchema),
  assessmentsController.saveSnapshot,
);
assessmentsRouter.get(
  '/:id/attempts',
  authenticate,
  authorize(RoleName.RECRUITER, RoleName.INSTITUTION_ADMIN, RoleName.PLATFORM_ADMIN),
  assessmentsController.listAttempts,
);
assessmentsRouter.get(
  '/:id/attempts/:attemptId/playback',
  authenticate,
  authorize(RoleName.RECRUITER, RoleName.INSTITUTION_ADMIN, RoleName.PLATFORM_ADMIN),
  assessmentsController.getPlayback,
);
assessmentsRouter.post(
  '/:id/mcqs',
  authenticate,
  authorize(RoleName.RECRUITER, RoleName.INSTITUTION_ADMIN, RoleName.PLATFORM_ADMIN),
  validateBody(createMcqSchema),
  assessmentsController.createMcq,
);
assessmentsRouter.get('/:id/mcqs', authenticate, assessmentsController.listMcqs);
assessmentsRouter.post(
  '/:id/mcqs/answer',
  authenticate,
  validateBody(answerMcqSchema),
  assessmentsController.answerMcq,
);

import { RoleName } from '@codearena/shared-types';
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validateBody } from '../../middleware/validate.js';
import { classroomsController } from './classrooms.controller.js';
import {
  classroomAnnouncementSchema,
  createAssignmentSchema,
  createClassroomSchema,
  joinClassroomSchema,
} from './classrooms.schema.js';

export const classroomsRouter: Router = Router();

classroomsRouter.get('/', authenticate, classroomsController.listMine);
classroomsRouter.post(
  '/',
  authenticate,
  authorize(RoleName.TEACHER, RoleName.INSTITUTION_ADMIN, RoleName.PLATFORM_ADMIN),
  validateBody(createClassroomSchema),
  classroomsController.create,
);
classroomsRouter.post(
  '/join',
  authenticate,
  authorize(RoleName.STUDENT, RoleName.DEVELOPER),
  validateBody(joinClassroomSchema),
  classroomsController.join,
);
classroomsRouter.get('/:id', authenticate, classroomsController.getById);
classroomsRouter.post(
  '/:id/assignments',
  authenticate,
  authorize(RoleName.TEACHER, RoleName.INSTITUTION_ADMIN, RoleName.PLATFORM_ADMIN),
  validateBody(createAssignmentSchema),
  classroomsController.createAssignment,
);
classroomsRouter.get(
  '/:id/gradebook',
  authenticate,
  authorize(RoleName.TEACHER, RoleName.INSTITUTION_ADMIN, RoleName.PLATFORM_ADMIN),
  classroomsController.gradebook,
);
classroomsRouter.get(
  '/:id/similarity',
  authenticate,
  authorize(RoleName.TEACHER, RoleName.INSTITUTION_ADMIN, RoleName.PLATFORM_ADMIN),
  classroomsController.similarity,
);
classroomsRouter.post(
  '/:id/announce',
  authenticate,
  authorize(RoleName.TEACHER, RoleName.INSTITUTION_ADMIN, RoleName.PLATFORM_ADMIN),
  validateBody(classroomAnnouncementSchema),
  classroomsController.announce,
);

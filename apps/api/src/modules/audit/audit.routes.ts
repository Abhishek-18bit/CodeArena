import { RoleName } from '@codearena/shared-types';
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { auditController } from './audit.controller.js';

export const auditRouter: Router = Router();

auditRouter.get(
  '/',
  authenticate,
  authorize(RoleName.PLATFORM_ADMIN, RoleName.INSTITUTION_ADMIN),
  auditController.list,
);

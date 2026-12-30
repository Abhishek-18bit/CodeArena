import { RoleName } from '@codearena/shared-types';
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validateBody } from '../../middleware/validate.js';
import { organizationsController } from './organizations.controller.js';
import {
  createOrgApiKeySchema,
  createOrganizationSchema,
  createOrgWebhookSchema,
  orgBrandingSchema,
} from './organizations.schema.js';

export const organizationsRouter: Router = Router();

organizationsRouter.get('/', authenticate, organizationsController.listMine);
organizationsRouter.post(
  '/',
  authenticate,
  authorize(RoleName.RECRUITER, RoleName.INSTITUTION_ADMIN, RoleName.PLATFORM_ADMIN),
  validateBody(createOrganizationSchema),
  organizationsController.create,
);
organizationsRouter.patch(
  '/:id/branding',
  authenticate,
  authorize(RoleName.RECRUITER, RoleName.INSTITUTION_ADMIN, RoleName.PLATFORM_ADMIN),
  validateBody(orgBrandingSchema),
  organizationsController.updateBranding,
);
organizationsRouter.post(
  '/:id/api-keys',
  authenticate,
  authorize(RoleName.RECRUITER, RoleName.INSTITUTION_ADMIN, RoleName.PLATFORM_ADMIN),
  validateBody(createOrgApiKeySchema),
  organizationsController.createApiKey,
);
organizationsRouter.get(
  '/:id/webhooks',
  authenticate,
  authorize(RoleName.RECRUITER, RoleName.INSTITUTION_ADMIN, RoleName.PLATFORM_ADMIN),
  organizationsController.listWebhooks,
);
organizationsRouter.post(
  '/:id/webhooks',
  authenticate,
  authorize(RoleName.RECRUITER, RoleName.INSTITUTION_ADMIN, RoleName.PLATFORM_ADMIN),
  validateBody(createOrgWebhookSchema),
  organizationsController.createWebhook,
);
organizationsRouter.get(
  '/:id/skill-matrix',
  authenticate,
  authorize(RoleName.RECRUITER, RoleName.INSTITUTION_ADMIN, RoleName.PLATFORM_ADMIN),
  organizationsController.skillMatrix,
);

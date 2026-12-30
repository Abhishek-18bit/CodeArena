import { z } from 'zod';

export {
  createOrganizationSchema,
  orgBrandingSchema,
  createOrgApiKeySchema,
  createOrgWebhookSchema,
  type CreateOrganizationInput,
  type OrgBrandingInput,
  type CreateOrgApiKeyInput,
  type CreateOrgWebhookInput,
} from '@codearena/validation';

export const orgIdParamSchema = z.object({
  id: z.string().uuid(),
});

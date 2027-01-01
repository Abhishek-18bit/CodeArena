import { z } from 'zod';

export {
  updateProfileSchema,
  updateHandleSchema,
  handleQuerySchema,
  type UpdateProfileInput,
  type UpdateHandleInput,
  type HandleQuery,
} from '@codearena/validation';

export const userIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const portfolioParamSchema = z.object({
  id: z.string().trim().min(1).max(64),
});

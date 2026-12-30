import { z } from 'zod';

export { updateProfileSchema, type UpdateProfileInput } from '@codearena/validation';

export const userIdParamSchema = z.object({
  id: z.string().uuid(),
});

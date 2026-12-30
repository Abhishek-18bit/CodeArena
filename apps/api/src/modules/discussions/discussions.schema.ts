import { z } from 'zod';

export { createDiscussionSchema, type CreateDiscussionInput } from '@codearena/validation';

export const discussionIdParamSchema = z.object({
  id: z.string().uuid(),
});

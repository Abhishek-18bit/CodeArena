import { z } from 'zod';

export { paginationQuerySchema } from '@codearena/validation';

export const notificationIdParamSchema = z.object({
  id: z.string().uuid(),
});

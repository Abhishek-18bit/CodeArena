import { z } from 'zod';

export { createDuelSchema, type CreateDuelInput } from '@codearena/validation';

export const duelIdParamSchema = z.object({
  id: z.string().uuid(),
});

import { z } from 'zod';

export {
  createContestSchema,
  paginationQuerySchema,
  type CreateContestInput,
} from '@codearena/validation';

export const contestIdOrSlugParamSchema = z.object({
  id: z.string().min(1),
});

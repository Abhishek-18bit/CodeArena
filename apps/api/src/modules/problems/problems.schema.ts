import { z } from 'zod';

export {
  problemListQuerySchema,
  createProblemSchema,
  updateProblemSchema,
  type ProblemListQuery,
  type CreateProblemInput,
  type UpdateProblemInput,
} from '@codearena/validation';

export const problemIdOrSlugParamSchema = z.object({
  id: z.string().min(1),
});

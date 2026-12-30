import { z } from 'zod';

export {
  runCodeSchema,
  submitCodeSchema,
  submissionListQuerySchema,
  submissionReviewSchema,
  type RunCodeInput,
  type SubmitCodeInput,
  type SubmissionListQuery,
  type SubmissionReviewInput,
} from '@codearena/validation';

export const submissionIdParamSchema = z.object({
  id: z.string().uuid(),
});

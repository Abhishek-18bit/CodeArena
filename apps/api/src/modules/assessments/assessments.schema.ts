import { z } from 'zod';

export {
  bulkInviteSchema,
  codeSnapshotSchema,
  createAssessmentSchema,
  createMcqSchema,
  integrityEventSchema,
  inviteCandidateSchema,
  startAssessmentSchema,
  type BulkInviteInput,
  type CodeSnapshotInput,
  type CreateAssessmentInput,
  type CreateMcqInput,
  type IntegrityEventInput,
  type InviteCandidateInput,
  type StartAssessmentInput,
} from '@codearena/validation';

export const assessmentIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const attemptPlaybackParamSchema = z.object({
  id: z.string().uuid(),
  attemptId: z.string().uuid(),
});

export const answerMcqSchema = z.object({
  mcqId: z.string().uuid(),
  selectedIndex: z.number().int().min(0).max(5),
});

export type AnswerMcqInput = z.infer<typeof answerMcqSchema>;

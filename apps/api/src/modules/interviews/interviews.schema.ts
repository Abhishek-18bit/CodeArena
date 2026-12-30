import { z } from 'zod';

export {
  createInterviewRoomSchema,
  updateInterviewRoomSchema,
  type CreateInterviewRoomInput,
  type UpdateInterviewRoomInput,
} from '@codearena/validation';

export const interviewCodeParamSchema = z.object({
  code: z.string().trim().min(4).max(20),
});

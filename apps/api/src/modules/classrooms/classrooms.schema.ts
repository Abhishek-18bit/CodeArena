import { z } from 'zod';

export {
  classroomAnnouncementSchema,
  createAssignmentSchema,
  createClassroomSchema,
  joinClassroomSchema,
  type ClassroomAnnouncementInput,
  type CreateAssignmentInput,
  type CreateClassroomInput,
  type JoinClassroomInput,
} from '@codearena/validation';

export const classroomIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const similarityQuerySchema = z.object({
  problemId: z.string().uuid(),
});

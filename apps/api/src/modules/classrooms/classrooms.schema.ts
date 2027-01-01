import { z } from 'zod';

export {
  classroomAnnouncementSchema,
  createAssignmentSchema,
  createClassroomNoteSchema,
  createClassroomSchema,
  finalizeNoteAttachmentSchema,
  joinClassroomSchema,
  pinClassroomAnnouncementSchema,
  requestNoteUploadUrlSchema,
  reviewClassroomMemberSchema,
  updateClassroomMemberSchema,
  updateClassroomNoteSchema,
  updateClassroomSchema,
  type ClassroomAnnouncementInput,
  type CreateAssignmentInput,
  type CreateClassroomInput,
  type CreateClassroomNoteInput,
  type FinalizeNoteAttachmentInput,
  type JoinClassroomInput,
  type PinClassroomAnnouncementInput,
  type RequestNoteUploadUrlInput,
  type ReviewClassroomMemberInput,
  type UpdateClassroomInput,
  type UpdateClassroomMemberInput,
  type UpdateClassroomNoteInput,
} from '@codearena/validation';

export const classroomIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const classroomMemberParamSchema = z.object({
  id: z.string().uuid(),
  studentId: z.string().uuid(),
});

export const classroomAnnouncementParamSchema = z.object({
  id: z.string().uuid(),
  announcementId: z.string().uuid(),
});

export const classroomNoteParamSchema = z.object({
  id: z.string().uuid(),
  noteId: z.string().uuid(),
});

export const classroomAttachmentParamSchema = z.object({
  id: z.string().uuid(),
  attachmentId: z.string().uuid(),
});

export const listMembersQuerySchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'REMOVED']).optional(),
});

export const similarityQuerySchema = z.object({
  problemId: z.string().uuid(),
});

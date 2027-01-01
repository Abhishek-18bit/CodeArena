import { RoleName } from '@codearena/shared-types';
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validateBody } from '../../middleware/validate.js';
import { classroomsController } from './classrooms.controller.js';
import {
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
} from './classrooms.schema.js';

export const classroomsRouter: Router = Router();

const teacherOnly = authorize(
  RoleName.TEACHER,
  RoleName.INSTITUTION_ADMIN,
  RoleName.PLATFORM_ADMIN,
);

classroomsRouter.get('/', authenticate, classroomsController.listMine);
classroomsRouter.post('/', authenticate, teacherOnly, validateBody(createClassroomSchema), classroomsController.create);
classroomsRouter.post(
  '/join',
  authenticate,
  authorize(RoleName.STUDENT, RoleName.DEVELOPER),
  validateBody(joinClassroomSchema),
  classroomsController.join,
);
classroomsRouter.get('/:id', authenticate, classroomsController.getById);
classroomsRouter.patch('/:id', authenticate, teacherOnly, validateBody(updateClassroomSchema), classroomsController.update);
classroomsRouter.post('/:id/regenerate-code', authenticate, teacherOnly, classroomsController.regenerateJoinCode);
classroomsRouter.get('/:id/members', authenticate, teacherOnly, classroomsController.listMembers);
classroomsRouter.post(
  '/:id/members/:studentId/review',
  authenticate,
  teacherOnly,
  validateBody(reviewClassroomMemberSchema),
  classroomsController.reviewMember,
);
classroomsRouter.patch(
  '/:id/members/:studentId',
  authenticate,
  teacherOnly,
  validateBody(updateClassroomMemberSchema),
  classroomsController.updateMember,
);
classroomsRouter.delete('/:id/members/:studentId', authenticate, teacherOnly, classroomsController.removeMember);
classroomsRouter.post(
  '/:id/assignments',
  authenticate,
  teacherOnly,
  validateBody(createAssignmentSchema),
  classroomsController.createAssignment,
);
classroomsRouter.get('/:id/gradebook', authenticate, teacherOnly, classroomsController.gradebook);
classroomsRouter.get('/:id/similarity', authenticate, teacherOnly, classroomsController.similarity);
classroomsRouter.get('/:id/announcements', authenticate, classroomsController.listAnnouncements);
classroomsRouter.post(
  '/:id/announce',
  authenticate,
  teacherOnly,
  validateBody(classroomAnnouncementSchema),
  classroomsController.announce,
);
classroomsRouter.patch(
  '/:id/announcements/:announcementId/pin',
  authenticate,
  teacherOnly,
  validateBody(pinClassroomAnnouncementSchema),
  classroomsController.pinAnnouncement,
);
classroomsRouter.delete(
  '/:id/announcements/:announcementId',
  authenticate,
  teacherOnly,
  classroomsController.deleteAnnouncement,
);
classroomsRouter.post(
  '/:id/notes/upload-url',
  authenticate,
  teacherOnly,
  validateBody(requestNoteUploadUrlSchema),
  classroomsController.requestNoteUploadUrl,
);
classroomsRouter.get(
  '/:id/notes/attachments/:attachmentId/download',
  authenticate,
  classroomsController.getNoteAttachmentDownloadUrl,
);
classroomsRouter.delete(
  '/:id/notes/attachments/:attachmentId',
  authenticate,
  teacherOnly,
  classroomsController.deleteNoteAttachment,
);
classroomsRouter.post(
  '/:id/notes/:noteId/attachments',
  authenticate,
  teacherOnly,
  validateBody(finalizeNoteAttachmentSchema),
  classroomsController.finalizeNoteAttachment,
);
classroomsRouter.get('/:id/notes', authenticate, classroomsController.listNotes);
classroomsRouter.post(
  '/:id/notes',
  authenticate,
  teacherOnly,
  validateBody(createClassroomNoteSchema),
  classroomsController.createNote,
);
classroomsRouter.patch(
  '/:id/notes/:noteId',
  authenticate,
  teacherOnly,
  validateBody(updateClassroomNoteSchema),
  classroomsController.updateNote,
);
classroomsRouter.delete('/:id/notes/:noteId', authenticate, teacherOnly, classroomsController.deleteNote);

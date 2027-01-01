import type { ClassroomJoinRequestStatus } from '@codearena/shared-types';
import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../shared/response.js';
import {
  classroomAnnouncementParamSchema,
  classroomAttachmentParamSchema,
  classroomIdParamSchema,
  classroomMemberParamSchema,
  classroomNoteParamSchema,
  listMembersQuerySchema,
  similarityQuerySchema,
} from './classrooms.schema.js';
import { classroomsService } from './classrooms.service.js';

export const classroomsController = {
  async listMine(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await classroomsService.listMine(req.user!.userId);
      return sendSuccess(res, 200, 'Classrooms fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await classroomsService.create(req.user!.userId, req.body);
      return sendSuccess(res, 201, 'Classroom created', result);
    } catch (err) {
      next(err);
    }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = classroomIdParamSchema.parse(req.params);
      const result = await classroomsService.update(id, req.user!.userId, req.body, req.user!.roles);
      return sendSuccess(res, 200, 'Classroom updated', result);
    } catch (err) {
      next(err);
    }
  },

  async regenerateJoinCode(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = classroomIdParamSchema.parse(req.params);
      const result = await classroomsService.regenerateJoinCode(
        id,
        req.user!.userId,
        req.user!.roles,
      );
      return sendSuccess(res, 200, 'Join code regenerated', result);
    } catch (err) {
      next(err);
    }
  },

  async join(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await classroomsService.join(req.user!.userId, req.body);
      const msg =
        result.myMembershipStatus === 'PENDING' ? 'Join request submitted' : 'Joined classroom';
      return sendSuccess(res, result.myMembershipStatus === 'PENDING' ? 202 : 200, msg, result);
    } catch (err) {
      next(err);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = classroomIdParamSchema.parse(req.params);
      const result = await classroomsService.getById(id, req.user!.userId, req.user!.roles);
      return sendSuccess(res, 200, 'Classroom fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async listMembers(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = classroomIdParamSchema.parse(req.params);
      const { status } = listMembersQuerySchema.parse(req.query);
      const result = await classroomsService.listMembers(
        id,
        req.user!.userId,
        req.user!.roles,
        status as ClassroomJoinRequestStatus | undefined,
      );
      return sendSuccess(res, 200, 'Classroom roster fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async reviewMember(req: Request, res: Response, next: NextFunction) {
    try {
      const { id, studentId } = classroomMemberParamSchema.parse(req.params);
      const result = await classroomsService.reviewMember(
        id,
        studentId,
        req.user!.userId,
        req.body.decision,
        req.user!.roles,
      );
      return sendSuccess(res, 200, 'Membership updated', result);
    } catch (err) {
      next(err);
    }
  },

  async updateMember(req: Request, res: Response, next: NextFunction) {
    try {
      const { id, studentId } = classroomMemberParamSchema.parse(req.params);
      const result = await classroomsService.updateMember(
        id,
        studentId,
        req.user!.userId,
        req.body,
        req.user!.roles,
      );
      return sendSuccess(res, 200, 'Student updated', result);
    } catch (err) {
      next(err);
    }
  },

  async removeMember(req: Request, res: Response, next: NextFunction) {
    try {
      const { id, studentId } = classroomMemberParamSchema.parse(req.params);
      const result = await classroomsService.removeMember(
        id,
        studentId,
        req.user!.userId,
        req.user!.roles,
      );
      return sendSuccess(res, 200, 'Student removed', result);
    } catch (err) {
      next(err);
    }
  },

  async createAssignment(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = classroomIdParamSchema.parse(req.params);
      const result = await classroomsService.createAssignment(
        id,
        req.user!.userId,
        req.body,
        req.user!.roles,
      );
      return sendSuccess(res, 201, 'Assignment created', result);
    } catch (err) {
      next(err);
    }
  },

  async gradebook(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = classroomIdParamSchema.parse(req.params);
      const result = await classroomsService.gradebook(id, req.user!.userId, req.user!.roles);

      if (req.query.format === 'csv') {
        const csv = classroomsService.gradebookToCsv(result);
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="classroom-${id}-gradebook.csv"`);
        res.status(200).send(csv);
        return;
      }

      return sendSuccess(res, 200, 'Gradebook fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async listAnnouncements(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = classroomIdParamSchema.parse(req.params);
      const result = await classroomsService.listAnnouncements(
        id,
        req.user!.userId,
        req.user!.roles,
      );
      return sendSuccess(res, 200, 'Announcements fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async announce(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = classroomIdParamSchema.parse(req.params);
      const result = await classroomsService.announce(
        id,
        req.user!.userId,
        req.body,
        req.user!.roles,
      );
      return sendSuccess(res, 201, 'Announcement sent', result);
    } catch (err) {
      next(err);
    }
  },

  async pinAnnouncement(req: Request, res: Response, next: NextFunction) {
    try {
      const { id, announcementId } = classroomAnnouncementParamSchema.parse(req.params);
      const result = await classroomsService.pinAnnouncement(
        id,
        announcementId,
        req.user!.userId,
        req.body.isPinned,
        req.user!.roles,
      );
      return sendSuccess(res, 200, 'Announcement updated', result);
    } catch (err) {
      next(err);
    }
  },

  async deleteAnnouncement(req: Request, res: Response, next: NextFunction) {
    try {
      const { id, announcementId } = classroomAnnouncementParamSchema.parse(req.params);
      const result = await classroomsService.deleteAnnouncement(
        id,
        announcementId,
        req.user!.userId,
        req.user!.roles,
      );
      return sendSuccess(res, 200, 'Announcement deleted', result);
    } catch (err) {
      next(err);
    }
  },

  async listNotes(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = classroomIdParamSchema.parse(req.params);
      const result = await classroomsService.listNotes(id, req.user!.userId, req.user!.roles);
      return sendSuccess(res, 200, 'Class notes fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async createNote(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = classroomIdParamSchema.parse(req.params);
      const result = await classroomsService.createNote(
        id,
        req.user!.userId,
        req.body,
        req.user!.roles,
      );
      return sendSuccess(res, 201, 'Class note created', result);
    } catch (err) {
      next(err);
    }
  },

  async updateNote(req: Request, res: Response, next: NextFunction) {
    try {
      const { id, noteId } = classroomNoteParamSchema.parse(req.params);
      const result = await classroomsService.updateNote(
        id,
        noteId,
        req.user!.userId,
        req.body,
        req.user!.roles,
      );
      return sendSuccess(res, 200, 'Class note updated', result);
    } catch (err) {
      next(err);
    }
  },

  async deleteNote(req: Request, res: Response, next: NextFunction) {
    try {
      const { id, noteId } = classroomNoteParamSchema.parse(req.params);
      const result = await classroomsService.deleteNote(
        id,
        noteId,
        req.user!.userId,
        req.user!.roles,
      );
      return sendSuccess(res, 200, 'Class note deleted', result);
    } catch (err) {
      next(err);
    }
  },

  async requestNoteUploadUrl(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = classroomIdParamSchema.parse(req.params);
      const result = await classroomsService.requestNoteUploadUrl(
        id,
        req.user!.userId,
        req.body,
        req.user!.roles,
      );
      return sendSuccess(res, 200, 'Upload URL generated', result);
    } catch (err) {
      next(err);
    }
  },

  async finalizeNoteAttachment(req: Request, res: Response, next: NextFunction) {
    try {
      const { id, noteId } = classroomNoteParamSchema.parse(req.params);
      const result = await classroomsService.finalizeNoteAttachment(
        id,
        noteId,
        req.user!.userId,
        req.body,
        req.user!.roles,
      );
      return sendSuccess(res, 201, 'Attachment saved', result);
    } catch (err) {
      next(err);
    }
  },

  async getNoteAttachmentDownloadUrl(req: Request, res: Response, next: NextFunction) {
    try {
      const { id, attachmentId } = classroomAttachmentParamSchema.parse(req.params);
      const result = await classroomsService.getNoteAttachmentDownloadUrl(
        id,
        attachmentId,
        req.user!.userId,
        req.user!.roles,
      );
      return sendSuccess(res, 200, 'Download URL generated', result);
    } catch (err) {
      next(err);
    }
  },

  async deleteNoteAttachment(req: Request, res: Response, next: NextFunction) {
    try {
      const { id, attachmentId } = classroomAttachmentParamSchema.parse(req.params);
      const result = await classroomsService.deleteNoteAttachment(
        id,
        attachmentId,
        req.user!.userId,
        req.user!.roles,
      );
      return sendSuccess(res, 200, 'Attachment deleted', result);
    } catch (err) {
      next(err);
    }
  },

  async similarity(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = classroomIdParamSchema.parse(req.params);
      const { problemId } = similarityQuerySchema.parse(req.query);
      const result = await classroomsService.similarity(
        id,
        req.user!.userId,
        problemId,
        req.user!.roles,
      );
      return sendSuccess(res, 200, 'Similarity report generated', result);
    } catch (err) {
      next(err);
    }
  },
};

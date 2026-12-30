import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../shared/response.js';
import { classroomIdParamSchema, similarityQuerySchema } from './classrooms.schema.js';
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

  async join(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await classroomsService.join(req.user!.userId, req.body.joinCode);
      return sendSuccess(res, 200, 'Joined classroom', result);
    } catch (err) {
      next(err);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = classroomIdParamSchema.parse(req.params);
      const result = await classroomsService.getById(id, req.user!.userId);
      return sendSuccess(res, 200, 'Classroom fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async createAssignment(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = classroomIdParamSchema.parse(req.params);
      const result = await classroomsService.createAssignment(id, req.user!.userId, req.body);
      return sendSuccess(res, 201, 'Assignment created', result);
    } catch (err) {
      next(err);
    }
  },

  async gradebook(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = classroomIdParamSchema.parse(req.params);
      const result = await classroomsService.gradebook(id, req.user!.userId);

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

  async announce(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = classroomIdParamSchema.parse(req.params);
      const result = await classroomsService.announce(id, req.user!.userId, req.body);
      return sendSuccess(res, 201, 'Announcement sent', result);
    } catch (err) {
      next(err);
    }
  },

  async similarity(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = classroomIdParamSchema.parse(req.params);
      const { problemId } = similarityQuerySchema.parse(req.query);
      const result = await classroomsService.similarity(id, req.user!.userId, problemId);
      return sendSuccess(res, 200, 'Similarity report generated', result);
    } catch (err) {
      next(err);
    }
  },
};

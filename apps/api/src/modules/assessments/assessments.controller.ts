import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../shared/response.js';
import { assessmentIdParamSchema, attemptPlaybackParamSchema } from './assessments.schema.js';
import { assessmentsService } from './assessments.service.js';

export const assessmentsController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await assessmentsService.list(req.user!.userId);
      return sendSuccess(res, 200, 'Assessments fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await assessmentsService.create(req.user!.userId, req.body);
      return sendSuccess(res, 201, 'Assessment created', result);
    } catch (err) {
      next(err);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = assessmentIdParamSchema.parse(req.params);
      const result = await assessmentsService.getById(req.user!.userId, id);
      return sendSuccess(res, 200, 'Assessment fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async invite(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = assessmentIdParamSchema.parse(req.params);
      const result = await assessmentsService.invite(req.user!.userId, id, req.body);
      return sendSuccess(res, 201, 'Candidate invited', result);
    } catch (err) {
      next(err);
    }
  },

  async start(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = assessmentIdParamSchema.parse(req.params);
      const result = await assessmentsService.start(
        req.user!.userId,
        req.user!.email,
        id,
        req.body,
      );
      return sendSuccess(res, 201, 'Assessment started', result);
    } catch (err) {
      next(err);
    }
  },

  async submit(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = assessmentIdParamSchema.parse(req.params);
      const result = await assessmentsService.submit(req.user!.userId, id);
      return sendSuccess(res, 200, 'Assessment submitted', result);
    } catch (err) {
      next(err);
    }
  },

  async reports(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = assessmentIdParamSchema.parse(req.params);
      const rows = await assessmentsService.reports(req.user!.userId, id);

      if (req.query.format === 'csv') {
        const csv = assessmentsService.toCsv(rows);
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="assessment-${id}-report.csv"`);
        res.status(200).send(csv);
        return;
      }

      return sendSuccess(res, 200, 'Assessment reports fetched', rows);
    } catch (err) {
      next(err);
    }
  },

  async logEvent(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = assessmentIdParamSchema.parse(req.params);
      const result = await assessmentsService.logIntegrityEvent(req.user!.userId, id, req.body);
      return sendSuccess(res, 201, 'Integrity event logged', result);
    } catch (err) {
      next(err);
    }
  },

  async inviteBulk(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = assessmentIdParamSchema.parse(req.params);
      const result = await assessmentsService.inviteBulk(req.user!.userId, id, req.body);
      return sendSuccess(res, 201, 'Bulk invitations processed', result);
    } catch (err) {
      next(err);
    }
  },

  async saveSnapshot(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = assessmentIdParamSchema.parse(req.params);
      const result = await assessmentsService.saveSnapshot(req.user!.userId, id, req.body);
      return sendSuccess(res, 201, 'Code snapshot saved', result);
    } catch (err) {
      next(err);
    }
  },

  async listAttempts(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = assessmentIdParamSchema.parse(req.params);
      const result = await assessmentsService.listAttempts(req.user!.userId, id);
      return sendSuccess(res, 200, 'Assessment attempts retrieved', result);
    } catch (err) {
      next(err);
    }
  },

  async getPlayback(req: Request, res: Response, next: NextFunction) {
    try {
      const { id, attemptId } = attemptPlaybackParamSchema.parse(req.params);
      const result = await assessmentsService.getPlayback(req.user!.userId, id, attemptId);
      return sendSuccess(res, 200, 'Code playback retrieved', result);
    } catch (err) {
      next(err);
    }
  },

  async createMcq(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = assessmentIdParamSchema.parse(req.params);
      const result = await assessmentsService.createMcq(req.user!.userId, id, req.body);
      return sendSuccess(res, 201, 'MCQ created', result);
    } catch (err) {
      next(err);
    }
  },

  async listMcqs(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = assessmentIdParamSchema.parse(req.params);
      const result = await assessmentsService.listMcqs(id);
      return sendSuccess(res, 200, 'MCQs retrieved', result);
    } catch (err) {
      next(err);
    }
  },

  async answerMcq(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = assessmentIdParamSchema.parse(req.params);
      const result = await assessmentsService.answerMcq(req.user!.userId, id, req.body);
      return sendSuccess(res, 200, 'MCQ answer recorded', result);
    } catch (err) {
      next(err);
    }
  },
};

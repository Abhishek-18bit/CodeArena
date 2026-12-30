import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../shared/response.js';
import { orgIdParamSchema } from './organizations.schema.js';
import { organizationsService } from './organizations.service.js';

export const organizationsController = {
  async listMine(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await organizationsService.listMine(req.user!.userId);
      return sendSuccess(res, 200, 'Organizations fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await organizationsService.create(req.user!.userId, req.body);
      return sendSuccess(res, 201, 'Organization created', result);
    } catch (err) {
      next(err);
    }
  },

  async updateBranding(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = orgIdParamSchema.parse(req.params);
      const result = await organizationsService.updateBranding(req.user!.userId, id, req.body);
      return sendSuccess(res, 200, 'Organization branding updated', result);
    } catch (err) {
      next(err);
    }
  },

  async createApiKey(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = orgIdParamSchema.parse(req.params);
      const result = await organizationsService.createApiKey(req.user!.userId, id, req.body);
      return sendSuccess(res, 201, 'Organization API key created', result);
    } catch (err) {
      next(err);
    }
  },

  async listWebhooks(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = orgIdParamSchema.parse(req.params);
      const result = await organizationsService.listWebhooks(req.user!.userId, id);
      return sendSuccess(res, 200, 'Organization webhooks fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async createWebhook(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = orgIdParamSchema.parse(req.params);
      const result = await organizationsService.createWebhook(req.user!.userId, id, req.body);
      return sendSuccess(res, 201, 'Organization webhook created', result);
    } catch (err) {
      next(err);
    }
  },

  async skillMatrix(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = orgIdParamSchema.parse(req.params);
      const result = await organizationsService.getSkillMatrix(req.user!.userId, id);
      return sendSuccess(res, 200, 'Organization skill matrix fetched', result);
    } catch (err) {
      next(err);
    }
  },
};

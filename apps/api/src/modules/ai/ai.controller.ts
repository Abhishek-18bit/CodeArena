import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../shared/response.js';
import { aiService } from './ai.service.js';

export const aiController = {
  async explainCode(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await aiService.explainCode(req.body);
      return sendSuccess(res, 200, 'Code explanation generated', result);
    } catch (err) {
      next(err);
    }
  },

  async explainError(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await aiService.explainError(req.body);
      return sendSuccess(res, 200, 'Error explanation generated', result);
    } catch (err) {
      next(err);
    }
  },

  async hint(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await aiService.hint(req.body);
      return sendSuccess(res, 200, 'Hint generated', result);
    } catch (err) {
      next(err);
    }
  },

  async recommendations(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await aiService.recommendations(req.user!.userId);
      return sendSuccess(res, 200, 'Recommendations fetched', result);
    } catch (err) {
      next(err);
    }
  },

  async learningPlan(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await aiService.learningPlan(req.user!.userId);
      return sendSuccess(res, 200, 'Learning plan generated', result);
    } catch (err) {
      next(err);
    }
  },

  async analyzeComplexity(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await aiService.analyzeComplexity(req.body);
      return sendSuccess(res, 200, 'Complexity analysis complete', result);
    } catch (err) {
      next(err);
    }
  },

  async generateTestCases(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await aiService.generateTestCases(req.body);
      return sendSuccess(res, 200, 'Edge test cases generated', result);
    } catch (err) {
      next(err);
    }
  },
};

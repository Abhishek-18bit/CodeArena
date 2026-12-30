import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { blockDuringActiveAssessment } from '../../middleware/examGuard.js';
import { createRateLimiter } from '../../middleware/rateLimit.js';
import { validateBody } from '../../middleware/validate.js';
import { aiController } from './ai.controller.js';
import {
  analyzeComplexitySchema,
  explainCodeSchema,
  explainErrorSchema,
  generateTestCasesSchema,
  hintRequestSchema,
} from './ai.schema.js';

export const aiRouter: Router = Router();

const aiRateLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 20,
});

const examLock = blockDuringActiveAssessment('AI assistance');

aiRouter.post(
  '/explain-code',
  authenticate,
  examLock,
  aiRateLimiter,
  validateBody(explainCodeSchema),
  aiController.explainCode,
);
aiRouter.post(
  '/explain-error',
  authenticate,
  examLock,
  aiRateLimiter,
  validateBody(explainErrorSchema),
  aiController.explainError,
);
aiRouter.post('/hint', authenticate, examLock, aiRateLimiter, validateBody(hintRequestSchema), aiController.hint);
aiRouter.post(
  '/generate-test-cases',
  authenticate,
  examLock,
  aiRateLimiter,
  validateBody(generateTestCasesSchema),
  aiController.generateTestCases,
);
aiRouter.post(
  '/analyze-complexity',
  authenticate,
  examLock,
  aiRateLimiter,
  validateBody(analyzeComplexitySchema),
  aiController.analyzeComplexity,
);
aiRouter.get('/recommendations', authenticate, aiRateLimiter, aiController.recommendations);
aiRouter.get('/learning-plan', authenticate, aiRateLimiter, aiController.learningPlan);

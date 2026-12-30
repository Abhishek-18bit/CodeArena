import { AttemptStatus } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../config/database.js';
import { AppError } from '../shared/errors.js';

export async function hasActiveAssessment(userId: string): Promise<boolean> {
  try {
    if (typeof prisma?.assessmentAttempt?.findFirst !== 'function') {
      return false;
    }
    const active = await prisma.assessmentAttempt.findFirst({
      where: {
        userId,
        status: AttemptStatus.IN_PROGRESS,
        deadlineAt: { gt: new Date() },
      },
      select: { id: true },
    });
    return Boolean(active);
  } catch {
    return false;
  }
}

export function blockDuringActiveAssessment(featureName: string) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const userId = req.user?.userId;
    if (!userId) {
      next();
      return;
    }

    const active = await hasActiveAssessment(userId);
    if (active) {
      next(
        new AppError(403, 'FORBIDDEN', `${featureName} is disabled during an active timed assessment`),
      );
      return;
    }

    next();
  };
}

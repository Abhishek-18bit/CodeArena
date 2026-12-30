import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../shared/errors.js';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export function createRateLimiter(options: { windowMs: number; maxRequests: number }) {
  const store = new Map<string, RateLimitEntry>();

  return (req: Request, _res: Response, next: NextFunction): void => {
    const key = req.user?.userId ?? req.ip ?? 'anonymous';
    const now = Date.now();
    const existing = store.get(key);

    if (!existing || existing.resetAt <= now) {
      store.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    if (existing.count >= options.maxRequests) {
      next(new AppError(429, 'RATE_LIMITED', 'Too many requests. Please try again later.'));
      return;
    }

    existing.count += 1;
    next();
  };
}

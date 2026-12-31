import type { NextFunction, Request, Response } from 'express';
import type { RoleName } from '@codearena/shared-types';
import { verifyAccessToken } from '../shared/crypto.js';
import { AppError } from '../shared/errors.js';

export interface AuthenticatedUser {
  userId: string;
  email: string;
  roles: RoleName[];
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError(401, 'UNAUTHORIZED', 'Missing or invalid authorization header');
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    throw new AppError(401, 'UNAUTHORIZED', 'Missing access token');
  }

  try {
    const payload = verifyAccessToken(token);
    if (payload.emailVerified === false) {
      throw new AppError(403, 'FORBIDDEN', 'Email verification required');
    }
    req.user = {
      userId: payload.sub,
      email: payload.email,
      roles: payload.roles,
    };
    next();
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid or expired access token');
  }
}

export function optionalAuthenticate(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next();
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    if (payload.emailVerified === false) {
      next();
      return;
    }
    req.user = {
      userId: payload.sub,
      email: payload.email,
      roles: payload.roles,
    };
  } catch {
    // Ignore invalid optional token and treat request as anonymous
  }

  next();
}

import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../shared/response.js';
import { authService } from './auth.service.js';

export const authController = {
  async startRegister(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.startRegister(req.body, req.ip || 'unknown');
      return sendSuccess(res, 200, 'Verification code sent to your Gmail address', result);
    } catch (err) {
      next(err);
    }
  },

  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.startRegister(req.body, req.ip || 'unknown');
      return sendSuccess(res, 200, 'Verification code sent to your Gmail address', result);
    } catch (err) {
      next(err);
    }
  },

  async verifyOtp(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.verifyEmailOtp(req.body);
      return sendSuccess(res, 201, 'Email verified and account created', result);
    } catch (err) {
      next(err);
    }
  },

  async resendOtp(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.resendEmailOtp(req.body, req.ip || 'unknown');
      return sendSuccess(res, 200, 'A new verification code has been sent', result);
    } catch (err) {
      next(err);
    }
  },

  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.login(req.body);
      return sendSuccess(res, 200, 'Login successful', result);
    } catch (err) {
      next(err);
    }
  },

  async refresh(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.refresh(req.body);
      return sendSuccess(res, 200, 'Tokens refreshed', result);
    } catch (err) {
      next(err);
    }
  },

  async logout(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.logout(req.user!.userId, req.body);
      return sendSuccess(res, 200, 'Logged out successfully', result);
    } catch (err) {
      next(err);
    }
  },

  async forgotPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.forgotPassword(req.body);
      return sendSuccess(res, 200, 'If the email exists, a reset link has been sent', result);
    } catch (err) {
      next(err);
    }
  },

  async resetPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.resetPassword(req.body);
      return sendSuccess(res, 200, 'Password reset successful', result);
    } catch (err) {
      next(err);
    }
  },

  async google(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.googleLogin(req.body);
      return sendSuccess(res, 200, 'Google login successful', result);
    } catch (err) {
      next(err);
    }
  },

  async sso(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.ssoLogin(req.body);
      return sendSuccess(res, 200, 'SSO login successful', result);
    } catch (err) {
      next(err);
    }
  },
};

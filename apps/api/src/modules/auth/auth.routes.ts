import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { createRateLimiter } from '../../middleware/rateLimit.js';
import { validateBody } from '../../middleware/validate.js';
import { authController } from './auth.controller.js';
import {
  forgotPasswordSchema,
  googleAuthSchema,
  loginSchema,
  logoutSchema,
  refreshTokenSchema,
  registerSchema,
  registerStartSchema,
  resendEmailOtpSchema,
  resetPasswordSchema,
  ssoLoginSchema,
  verifyEmailOtpSchema,
} from './auth.schema.js';

export const authRouter: Router = Router();

const authRateLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
});

authRouter.post(
  '/start-register',
  authRateLimiter,
  validateBody(registerStartSchema),
  authController.startRegister,
);
authRouter.post(
  '/verify-otp',
  authRateLimiter,
  validateBody(verifyEmailOtpSchema),
  authController.verifyOtp,
);
authRouter.post(
  '/resend-otp',
  authRateLimiter,
  validateBody(resendEmailOtpSchema),
  authController.resendOtp,
);
authRouter.post('/register', authRateLimiter, validateBody(registerSchema), authController.register);
authRouter.post('/login', authRateLimiter, validateBody(loginSchema), authController.login);
authRouter.post('/google', authRateLimiter, validateBody(googleAuthSchema), authController.google);
authRouter.post('/sso', authRateLimiter, validateBody(ssoLoginSchema), authController.sso);
authRouter.post('/refresh', authRateLimiter, validateBody(refreshTokenSchema), authController.refresh);
authRouter.post('/logout', authenticate, validateBody(logoutSchema), authController.logout);
authRouter.post(
  '/forgot-password',
  authRateLimiter,
  validateBody(forgotPasswordSchema),
  authController.forgotPassword,
);
authRouter.post(
  '/reset-password',
  authRateLimiter,
  validateBody(resetPasswordSchema),
  authController.resetPassword,
);

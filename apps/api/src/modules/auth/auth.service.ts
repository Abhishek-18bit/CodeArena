import dns from 'node:dns';
import { RoleName } from '@codearena/shared-types';
import {
  GMAIL_EMAIL_REGEX,
  canonicalizeEmail,
  maskEmail,
} from '@codearena/validation';
import { RoleName as PrismaRoleName } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { env } from '../../config/environment.js';
import { redis } from '../../config/redis.js';
import { notificationQueue } from '../../queues/notification.queue.js';
import {
  generateEmailOtp,
  generateOpaqueToken,
  hashEmailOtp,
  hashPassword,
  hashToken,
  signAccessToken,
  verifyEmailOtpHash,
  verifyPassword,
} from '../../shared/crypto.js';
import { sendDirectTransactionalEmail } from '../../shared/email.js';
import { AppError } from '../../shared/errors.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { authRepository } from './auth.repository.js';
import type {
  ForgotPasswordInput,
  GoogleAuthInput,
  LoginInput,
  LogoutInput,
  RefreshTokenInput,
  RegisterStartInput,
  ResendEmailOtpInput,
  ResetPasswordInput,
  SsoLoginInput,
  VerifyEmailOtpInput,
} from './auth.schema.js';

const REFRESH_TOKEN_TTL_DAYS = 7;
const RESET_TOKEN_TTL_MINUTES = 30;
const OTP_EXPIRY_MINUTES = 10;
const OTP_EXPIRY_SECONDS = OTP_EXPIRY_MINUTES * 60;
const OTP_RESEND_COOLDOWN_SECONDS = 60;
const OTP_RESEND_COOLDOWN_MS = OTP_RESEND_COOLDOWN_SECONDS * 1000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_IP_MAX_REQUESTS = 10;
const OTP_IP_WINDOW_SECONDS = 10 * 60;
const OTP_EMAIL_MAX_REQUESTS = 5;
const OTP_EMAIL_WINDOW_SECONDS = 15 * 60;
const MX_CHECK_TIMEOUT_MS = 2500;

const inMemoryRateLimitStore = new Map<string, { count: number; resetAt: number }>();

function extractRoles(userRoles: Array<{ role: { name: string } }>): RoleName[] {
  return userRoles.map((ur) => ur.role.name as RoleName);
}

function sanitizeUser(user: {
  id: string;
  email: string;
  name: string;
  handle?: string | null;
  handleUpdatedAt?: Date | null;
  bio: string | null;
  avatarUrl: string | null;
  githubUrl?: string | null;
  linkedinUrl?: string | null;
  preferredLanguage?: string | null;
  emailVerified?: boolean;
  emailVerifiedAt: Date | null;
  createdAt: Date;
  userRoles: Array<{ role: { name: string } }>;
}) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    handle: user.handle ?? null,
    handleUpdatedAt: user.handleUpdatedAt ? user.handleUpdatedAt.toISOString() : null,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    githubUrl: user.githubUrl ?? null,
    linkedinUrl: user.linkedinUrl ?? null,
    preferredLanguage: user.preferredLanguage ?? null,
    emailVerified: user.emailVerified ?? Boolean(user.emailVerifiedAt),
    emailVerifiedAt: user.emailVerifiedAt,
    createdAt: user.createdAt,
    roles: extractRoles(user.userRoles),
  };
}

function refreshExpiryDate(): Date {
  return new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
}

function assertStrictGmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  if (!GMAIL_EMAIL_REGEX.test(normalized)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Only @gmail.com addresses are allowed');
  }
  return normalized;
}

async function checkGmailMx(): Promise<void> {
  if (env.NODE_ENV === 'test') return;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      const timer = setTimeout(() => reject(new Error('DNS_MX_TIMEOUT')), MX_CHECK_TIMEOUT_MS);
      timer.unref?.();
    });
    const records = await Promise.race([dns.promises.resolveMx('gmail.com'), timeoutPromise]);
    if (!records || records.length === 0) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Email domain cannot receive mail');
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    console.warn('[auth:mx-check] Skipping MX check due to transient DNS error/timeout');
  }
}

async function incrementRateLimitKey(
  key: string,
  windowSeconds: number,
  maxRequests: number,
  message: string,
): Promise<void> {
  try {
    if (redis.status === 'wait' && env.NODE_ENV !== 'test') {
      await Promise.race([
        redis.connect(),
        new Promise<void>((_, reject) => setTimeout(() => reject(new Error('timeout')), 1500)),
      ]);
    }
    if (redis.status === 'ready') {
      const count = await redis.incr(key);
      if (count === 1) {
        await redis.expire(key, windowSeconds);
      }
      if (count > maxRequests) {
        throw new AppError(429, 'RATE_LIMITED', message);
      }
      return;
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
  }

  // Fallback for offline test/dev environments when Redis is unavailable
  const now = Date.now();
  const entry = inMemoryRateLimitStore.get(key);
  if (!entry || entry.resetAt <= now) {
    inMemoryRateLimitStore.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return;
  }
  if (entry.count >= maxRequests) {
    throw new AppError(429, 'RATE_LIMITED', message);
  }
  entry.count += 1;
}

async function enforceOtpSendRateLimits(canonicalEmail: string, clientIp: string): Promise<void> {
  const safeIp = (clientIp || 'unknown').trim();
  await Promise.all([
    incrementRateLimitKey(
      `auth:otp:ip:${safeIp}`,
      OTP_IP_WINDOW_SECONDS,
      OTP_IP_MAX_REQUESTS,
      'Too many verification code requests from this IP. Please try again later.',
    ),
    incrementRateLimitKey(
      `auth:otp:email:${canonicalEmail}`,
      OTP_EMAIL_WINDOW_SECONDS,
      OTP_EMAIL_MAX_REQUESTS,
      'Too many verification codes requested for this Gmail address. Please try again later.',
    ),
  ]);
}

async function assertCooldownElapsed(userId: string): Promise<void> {
  const latest = await authRepository.findLatestOtpByUserId(userId);
  if (!latest) return;
  const elapsedMs = Date.now() - latest.lastSentAt.getTime();
  if (elapsedMs < OTP_RESEND_COOLDOWN_MS) {
    const remainingSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsedMs) / 1000);
    throw new AppError(
      429,
      'RATE_LIMITED',
      `Please wait ${remainingSeconds}s before requesting a new verification code.`,
    );
  }
}

async function issueAndQueueEmailOtp(user: { id: string; email: string }): Promise<void> {
  const otp = generateEmailOtp();
  const otpHash = hashEmailOtp(user.id, otp);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + OTP_EXPIRY_SECONDS * 1000);
  const subject = 'Your CodeArena Verification Code';
  const body = `Your 6-digit CodeArena verification code is: ${otp}\n\nThis code expires in ${OTP_EXPIRY_MINUTES} minutes. If you did not request this, you can safely ignore this email.`;

  await authRepository.invalidateActiveOtpsForUser(user.id);
  await authRepository.createEmailVerificationOtp({
    email: user.email,
    userId: user.id,
    otpHash,
    expiresAt,
    lastSentAt: now,
  });

  // Prefer direct HTTPS delivery (port 443) when Brevo/Resend is configured on API
  // so OTP codes arrive immediately even if free-tier workers are asleep.
  let sentDirectly = false;
  try {
    sentDirectly = await sendDirectTransactionalEmail({
      to: user.email,
      subject,
      body,
    });
  } catch (err) {
    console.error('[auth:otp-email]', err instanceof Error ? err.message : 'Direct email failed');
    throw new AppError(
      503,
      'INTERNAL_ERROR',
      'Unable to send verification email right now. Please try again in a moment.',
    );
  }

  if (sentDirectly) {
    return;
  }

  await notificationQueue.add(
    'send-email-otp',
    {
      userId: user.id,
      channel: 'EMAIL',
      type: 'EMAIL_VERIFICATION_OTP',
      title: subject,
      body,
    },
    {
      removeOnComplete: true,
      removeOnFail: true,
    },
  );
}

export const authService = {
  async startRegister(input: RegisterStartInput, clientIp = 'unknown') {
    const email = assertStrictGmail(input.email);
    await checkGmailMx();

    const canonicalEmail = canonicalizeEmail(email);
    await enforceOtpSendRateLimits(canonicalEmail, clientIp);

    const existingByCanonical = await authRepository.findUserByCanonicalEmail(canonicalEmail);
    const existing =
      existingByCanonical ?? (await authRepository.findUserByEmail(email));

    if (existing && existing.emailVerified) {
      throw new AppError(409, 'CONFLICT', 'An account with this Gmail address already exists');
    }

    const passwordHash = await hashPassword(input.password);
    let user;
    if (existing) {
      await assertCooldownElapsed(existing.id);
      user = await authRepository.updateUnverifiedUser(existing.id, {
        email,
        canonicalEmail,
        passwordHash,
        name: input.name,
        roleName: input.role,
      });
    } else {
      user = await authRepository.createUserWithRole({
        email,
        canonicalEmail,
        passwordHash,
        name: input.name,
        roleName: input.role,
        emailVerified: false,
        emailVerifiedAt: null,
      });
    }

    await issueAndQueueEmailOtp(user);

    return {
      email: user.email,
      maskedEmail: maskEmail(user.email),
      expiresInSeconds: OTP_EXPIRY_SECONDS,
      resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
      requiresOtpVerification: true as const,
      emailVerified: false as const,
    };
  },

  async register(input: RegisterStartInput, clientIp = 'unknown') {
    return this.startRegister(input, clientIp);
  },

  async verifyEmailOtp(input: VerifyEmailOtpInput) {
    const email = assertStrictGmail(input.email);
    const canonicalEmail = canonicalizeEmail(email);

    const user =
      (await authRepository.findUserByCanonicalEmail(canonicalEmail)) ??
      (await authRepository.findUserByEmail(email));

    if (!user) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid or expired verification code');
    }

    if (user.emailVerified) {
      throw new AppError(409, 'CONFLICT', 'This email address is already verified. Please sign in.');
    }

    const otpRecord = await authRepository.findLatestActiveOtpByUserId(user.id);
    if (!otpRecord || otpRecord.consumedAt) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid or expired verification code');
    }

    if (otpRecord.expiresAt <= new Date()) {
      await authRepository.invalidateActiveOtpsForUser(user.id);
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Verification code has expired. Please request a new code.',
      );
    }

    if (otpRecord.attempts >= OTP_MAX_ATTEMPTS) {
      await authRepository.invalidateActiveOtpsForUser(user.id);
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Too many invalid attempts. Please request a new verification code.',
      );
    }

    const matches = verifyEmailOtpHash(user.id, input.otp, otpRecord.otpHash);
    if (!matches) {
      const nextAttempts = otpRecord.attempts + 1;
      const shouldInvalidate = nextAttempts >= OTP_MAX_ATTEMPTS;
      await authRepository.incrementOtpAttempts(otpRecord.id, shouldInvalidate);

      if (shouldInvalidate) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Too many invalid attempts. Please request a new verification code.',
        );
      }

      throw new AppError(
        400,
        'VALIDATION_ERROR',
        `Invalid verification code. ${OTP_MAX_ATTEMPTS - nextAttempts} attempt(s) remaining.`,
      );
    }

    const verifiedUser = await authRepository.consumeOtpAndVerifyUser(
      otpRecord.id,
      user.id,
      new Date(),
    );

    const roles = extractRoles(verifiedUser.userRoles);
    const accessToken = signAccessToken({
      sub: verifiedUser.id,
      email: verifiedUser.email,
      roles,
      emailVerified: true,
    });
    const rawRefreshToken = generateOpaqueToken();

    await authRepository.createRefreshToken({
      userId: verifiedUser.id,
      tokenHash: hashToken(rawRefreshToken),
      expiresAt: refreshExpiryDate(),
    });

    return {
      user: sanitizeUser(verifiedUser),
      accessToken,
      refreshToken: rawRefreshToken,
    };
  },

  async resendEmailOtp(input: ResendEmailOtpInput, clientIp = 'unknown') {
    const email = assertStrictGmail(input.email);
    await checkGmailMx();

    const canonicalEmail = canonicalizeEmail(email);
    await enforceOtpSendRateLimits(canonicalEmail, clientIp);

    const user =
      (await authRepository.findUserByCanonicalEmail(canonicalEmail)) ??
      (await authRepository.findUserByEmail(email));

    if (!user) {
      throw new AppError(404, 'NOT_FOUND', 'No pending signup found for this Gmail address');
    }

    if (user.emailVerified) {
      throw new AppError(409, 'CONFLICT', 'This email address is already verified. Please sign in.');
    }

    await assertCooldownElapsed(user.id);
    await issueAndQueueEmailOtp(user);

    return {
      email: user.email,
      maskedEmail: maskEmail(user.email),
      expiresInSeconds: OTP_EXPIRY_SECONDS,
      resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
      requiresOtpVerification: true as const,
    };
  },

  async login(input: LoginInput) {
    const normalizedEmail = input.email.trim().toLowerCase();
    const user = await authRepository.findUserByEmail(normalizedEmail);
    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid email or password');
    }

    const passwordValid = await verifyPassword(input.password, user.passwordHash);
    if (!passwordValid) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid email or password');
    }

    if (user.emailVerified === false) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Please verify your Gmail address with the 6-digit code before signing in.',
      );
    }

    const roles = extractRoles(user.userRoles);
    const accessToken = signAccessToken({
      sub: user.id,
      email: user.email,
      roles,
      emailVerified: true,
    });
    const rawRefreshToken = generateOpaqueToken();

    await authRepository.createRefreshToken({
      userId: user.id,
      tokenHash: hashToken(rawRefreshToken),
      expiresAt: refreshExpiryDate(),
    });

    return {
      user: sanitizeUser(user),
      accessToken,
      refreshToken: rawRefreshToken,
    };
  },

  async refresh(input: RefreshTokenInput) {
    const tokenHash = hashToken(input.refreshToken);
    const stored = await authRepository.findRefreshTokenByHash(tokenHash);

    if (!stored) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid refresh token');
    }

    // Reuse detection: if a revoked token is presented again, revoke all active tokens for that user.
    if (stored.revokedAt) {
      await authRepository.revokeAllUserRefreshTokens(stored.userId);
      throw new AppError(401, 'UNAUTHORIZED', 'Refresh token has been revoked');
    }

    if (stored.expiresAt <= new Date()) {
      throw new AppError(401, 'UNAUTHORIZED', 'Refresh token has expired');
    }

    if (stored.user.emailVerified === false) {
      throw new AppError(403, 'FORBIDDEN', 'Email verification required');
    }

    const roles = extractRoles(stored.user.userRoles);
    const accessToken = signAccessToken({
      sub: stored.user.id,
      email: stored.user.email,
      roles,
      emailVerified: true,
    });
    const nextRawRefreshToken = generateOpaqueToken();

    await authRepository.rotateRefreshToken(stored.id, {
      userId: stored.userId,
      tokenHash: hashToken(nextRawRefreshToken),
      expiresAt: refreshExpiryDate(),
    });

    return {
      accessToken,
      refreshToken: nextRawRefreshToken,
    };
  },

  async logout(userId: string, input: LogoutInput) {
    if (input.allSessions) {
      await authRepository.revokeAllUserRefreshTokens(userId);
    } else if (input.refreshToken) {
      await authRepository.revokeRefreshTokenByHash(hashToken(input.refreshToken), userId);
    } else {
      await authRepository.revokeAllUserRefreshTokens(userId);
    }

    return { revoked: true };
  },

  async forgotPassword(input: ForgotPasswordInput) {
    const user = await authRepository.findUserByEmail(input.email);
    if (user) {
      const rawToken = generateOpaqueToken();
      await authRepository.createPasswordResetToken({
        userId: user.id,
        tokenHash: hashToken(rawToken),
        expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000),
      });
      // Phase 7: enqueue email notification via notificationQueue
    }

    return { sent: true };
  },

  async resetPassword(input: ResetPasswordInput) {
    const tokenHash = hashToken(input.token);
    const stored = await authRepository.findPasswordResetTokenByHash(tokenHash);

    if (!stored || stored.usedAt || stored.expiresAt <= new Date()) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid or expired password reset token');
    }

    const newPasswordHash = await hashPassword(input.newPassword);
    await authRepository.completePasswordReset(stored.id, stored.userId, newPasswordHash);

    return { reset: true };
  },

  async googleLogin(input: GoogleAuthInput) {
    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(input.idToken)}`,
    );
    if (!res.ok) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid Google ID token');
    }

    const payload = (await res.json()) as {
      email?: string;
      name?: string;
      aud?: string;
      email_verified?: string;
    };

    if (!payload.email || payload.email_verified === 'false') {
      throw new AppError(401, 'UNAUTHORIZED', 'Unverified Google account');
    }
    if (env.GOOGLE_CLIENT_ID && payload.aud !== env.GOOGLE_CLIENT_ID) {
      throw new AppError(401, 'UNAUTHORIZED', 'Google token audience mismatch');
    }

    const normalizedEmail = payload.email.trim().toLowerCase();
    const canonicalEmail = canonicalizeEmail(normalizedEmail);
    const now = new Date();

    let user =
      (await authRepository.findUserByCanonicalEmail(canonicalEmail)) ??
      (await authRepository.findUserByEmail(normalizedEmail));
    if (!user) {
      const randomPasswordHash = await hashPassword(generateOpaqueToken());
      user = await authRepository.createUserWithRole({
        email: normalizedEmail,
        canonicalEmail,
        passwordHash: randomPasswordHash,
        name: payload.name || normalizedEmail.split('@')[0] || 'CodeArena User',
        roleName: input.role,
        emailVerified: true,
        emailVerifiedAt: now,
      });
    } else if (!user.emailVerified || !user.emailVerifiedAt) {
      user = await authRepository.markUserEmailVerified(
        user.id,
        user.emailVerifiedAt ?? now,
        canonicalEmail,
      );
    }

    const roles = extractRoles(user.userRoles);
    const accessToken = signAccessToken({
      sub: user.id,
      email: user.email,
      roles,
      emailVerified: true,
    });
    const rawRefreshToken = generateOpaqueToken();

    await authRepository.createRefreshToken({
      userId: user.id,
      tokenHash: hashToken(rawRefreshToken),
      expiresAt: refreshExpiryDate(),
    });

    return {
      user: sanitizeUser(user),
      accessToken,
      refreshToken: rawRefreshToken,
    };
  },

  async ssoLogin(input: SsoLoginInput) {
    const org = await prisma.organization.findUnique({
      where: { slug: input.organizationSlug },
    });

    if (!org || !org.ssoDomain) {
      throw new AppError(403, 'FORBIDDEN', 'Enterprise SSO is not configured for this organization');
    }

    const normalizedEmail = input.email.trim().toLowerCase();
    const emailDomain = normalizedEmail.split('@')[1]?.toLowerCase();
    if (!emailDomain || emailDomain !== org.ssoDomain.toLowerCase()) {
      throw new AppError(403, 'FORBIDDEN', 'Email domain does not match organization SSO domain');
    }

    const canonicalEmail = canonicalizeEmail(normalizedEmail);
    let user = await authRepository.findUserByEmail(normalizedEmail);
    if (!user) {
      const randomPasswordHash = await hashPassword(generateOpaqueToken());
      user = await authRepository.createUserWithRole({
        email: normalizedEmail,
        canonicalEmail,
        passwordHash: randomPasswordHash,
        name: normalizedEmail.split('@')[0] || 'SSO User',
        roleName: RoleName.STUDENT,
        emailVerified: true,
        emailVerifiedAt: new Date(),
      });
    }

    await prisma.organizationMember.upsert({
      where: {
        organizationId_userId: {
          organizationId: org.id,
          userId: user.id,
        },
      },
      update: {},
      create: {
        organizationId: org.id,
        userId: user.id,
        role: PrismaRoleName.STUDENT,
      },
    });

    const roles = extractRoles(user.userRoles);
    const accessToken = signAccessToken({
      sub: user.id,
      email: user.email,
      roles,
      emailVerified: true,
    });
    const rawRefreshToken = generateOpaqueToken();

    await authRepository.createRefreshToken({
      userId: user.id,
      tokenHash: hashToken(rawRefreshToken),
      expiresAt: refreshExpiryDate(),
    });

    await recordAuditLog({
      actorId: user.id,
      action: 'auth.sso_login',
      entityType: 'organization',
      entityId: org.id,
      metadata: { organizationSlug: org.slug, provider: org.ssoProvider ?? 'SAML' },
    });

    return {
      user: sanitizeUser(user),
      accessToken,
      refreshToken: rawRefreshToken,
      organization: {
        id: org.id,
        name: org.name,
        slug: org.slug,
        logoUrl: org.logoUrl,
        primaryColor: org.primaryColor,
      },
    };
  },
};

export function __resetOtpRateLimitFallbackForTests() {
  inMemoryRateLimitStore.clear();
}

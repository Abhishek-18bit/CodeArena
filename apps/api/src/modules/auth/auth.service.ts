import { RoleName } from '@codearena/shared-types';
import { RoleName as PrismaRoleName } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { env } from '../../config/environment.js';
import {
  generateOpaqueToken,
  hashPassword,
  hashToken,
  signAccessToken,
  verifyPassword,
} from '../../shared/crypto.js';
import { AppError } from '../../shared/errors.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { authRepository } from './auth.repository.js';
import type {
  ForgotPasswordInput,
  GoogleAuthInput,
  LoginInput,
  LogoutInput,
  RefreshTokenInput,
  RegisterInput,
  ResetPasswordInput,
  SsoLoginInput,
} from './auth.schema.js';

const REFRESH_TOKEN_TTL_DAYS = 7;
const RESET_TOKEN_TTL_MINUTES = 30;

function extractRoles(userRoles: Array<{ role: { name: string } }>): RoleName[] {
  return userRoles.map((ur) => ur.role.name as RoleName);
}

function sanitizeUser(user: {
  id: string;
  email: string;
  name: string;
  bio: string | null;
  avatarUrl: string | null;
  emailVerifiedAt: Date | null;
  createdAt: Date;
  userRoles: Array<{ role: { name: string } }>;
}) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    emailVerifiedAt: user.emailVerifiedAt,
    createdAt: user.createdAt,
    roles: extractRoles(user.userRoles),
  };
}

function refreshExpiryDate(): Date {
  return new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export const authService = {
  async register(input: RegisterInput) {
    const existing = await authRepository.findUserByEmail(input.email);
    if (existing) {
      throw new AppError(409, 'CONFLICT', 'An account with this email already exists');
    }

    const passwordHash = await hashPassword(input.password);
    const user = await authRepository.createUserWithRole({
      email: input.email,
      passwordHash,
      name: input.name,
      roleName: input.role,
    });

    const roles = extractRoles(user.userRoles);
    const accessToken = signAccessToken({ sub: user.id, email: user.email, roles });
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

  async login(input: LoginInput) {
    const user = await authRepository.findUserByEmail(input.email);
    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid email or password');
    }

    const passwordValid = await verifyPassword(input.password, user.passwordHash);
    if (!passwordValid) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid email or password');
    }

    const roles = extractRoles(user.userRoles);
    const accessToken = signAccessToken({ sub: user.id, email: user.email, roles });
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

    const roles = extractRoles(stored.user.userRoles);
    const accessToken = signAccessToken({
      sub: stored.user.id,
      email: stored.user.email,
      roles,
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

    let user = await authRepository.findUserByEmail(payload.email.toLowerCase());
    if (!user) {
      const randomPasswordHash = await hashPassword(generateOpaqueToken());
      user = await authRepository.createUserWithRole({
        email: payload.email.toLowerCase(),
        passwordHash: randomPasswordHash,
        name: payload.name || payload.email.split('@')[0] || 'CodeArena User',
        roleName: input.role,
      });
    }

    const roles = extractRoles(user.userRoles);
    const accessToken = signAccessToken({ sub: user.id, email: user.email, roles });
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

    const emailDomain = input.email.split('@')[1]?.toLowerCase();
    if (!emailDomain || emailDomain !== org.ssoDomain.toLowerCase()) {
      throw new AppError(403, 'FORBIDDEN', 'Email domain does not match organization SSO domain');
    }

    let user = await authRepository.findUserByEmail(input.email.toLowerCase());
    if (!user) {
      const randomPasswordHash = await hashPassword(generateOpaqueToken());
      user = await authRepository.createUserWithRole({
        email: input.email.toLowerCase(),
        passwordHash: randomPasswordHash,
        name: input.email.split('@')[0] || 'SSO User',
        roleName: RoleName.STUDENT,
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
    const accessToken = signAccessToken({ sub: user.id, email: user.email, roles });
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

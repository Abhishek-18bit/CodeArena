import type { RoleName as PrismaRoleName } from '@prisma/client';
import { prisma } from '../../config/database.js';

export const authRepository = {
  findUserByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email },
      include: {
        userRoles: {
          include: { role: true },
        },
      },
    });
  },

  findUserByCanonicalEmail(canonicalEmail: string) {
    return prisma.user.findUnique({
      where: { canonicalEmail },
      include: {
        userRoles: {
          include: { role: true },
        },
      },
    });
  },

  findUserById(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      include: {
        userRoles: {
          include: { role: true },
        },
      },
    });
  },

  async createUserWithRole(data: {
    email: string;
    canonicalEmail: string;
    passwordHash: string;
    name: string;
    roleName: PrismaRoleName;
    emailVerified?: boolean;
    emailVerifiedAt?: Date | null;
  }) {
    return prisma.$transaction(async (tx) => {
      const role = await tx.role.upsert({
        where: { name: data.roleName },
        update: {},
        create: { name: data.roleName },
      });

      return tx.user.create({
        data: {
          email: data.email,
          canonicalEmail: data.canonicalEmail,
          passwordHash: data.passwordHash,
          name: data.name,
          emailVerified: data.emailVerified ?? false,
          emailVerifiedAt: data.emailVerifiedAt ?? null,
          userRoles: {
            create: { roleId: role.id },
          },
        },
        include: {
          userRoles: {
            include: { role: true },
          },
        },
      });
    });
  },

  async updateUnverifiedUser(
    userId: string,
    data: {
      email: string;
      canonicalEmail: string;
      passwordHash: string;
      name: string;
      roleName: PrismaRoleName;
    },
  ) {
    return prisma.$transaction(async (tx) => {
      const role = await tx.role.upsert({
        where: { name: data.roleName },
        update: {},
        create: { name: data.roleName },
      });

      await tx.userRole.deleteMany({ where: { userId } });

      return tx.user.update({
        where: { id: userId },
        data: {
          email: data.email,
          canonicalEmail: data.canonicalEmail,
          passwordHash: data.passwordHash,
          name: data.name,
          userRoles: {
            create: { roleId: role.id },
          },
        },
        include: {
          userRoles: {
            include: { role: true },
          },
        },
      });
    });
  },

  markUserEmailVerified(userId: string, emailVerifiedAt: Date, canonicalEmail?: string) {
    return prisma.user.update({
      where: { id: userId },
      data: {
        emailVerified: true,
        emailVerifiedAt,
        ...(canonicalEmail ? { canonicalEmail } : {}),
      },
      include: {
        userRoles: {
          include: { role: true },
        },
      },
    });
  },

  findLatestActiveOtpByUserId(userId: string) {
    return prisma.emailVerificationOtp.findFirst({
      where: { userId, consumedAt: null },
      orderBy: { createdAt: 'desc' },
    });
  },

  findLatestOtpByUserId(userId: string) {
    return prisma.emailVerificationOtp.findFirst({
      where: { userId },
      orderBy: { lastSentAt: 'desc' },
    });
  },

  invalidateActiveOtpsForUser(userId: string) {
    return prisma.emailVerificationOtp.updateMany({
      where: { userId, consumedAt: null },
      data: { consumedAt: new Date() },
    });
  },

  createEmailVerificationOtp(data: {
    email: string;
    userId: string;
    otpHash: string;
    expiresAt: Date;
    lastSentAt: Date;
  }) {
    return prisma.emailVerificationOtp.create({ data });
  },

  incrementOtpAttempts(otpId: string, invalidate: boolean) {
    return prisma.emailVerificationOtp.update({
      where: { id: otpId },
      data: {
        attempts: { increment: 1 },
        ...(invalidate ? { consumedAt: new Date() } : {}),
      },
    });
  },

  async consumeOtpAndVerifyUser(otpId: string, userId: string, verifiedAt: Date) {
    const [, , updatedUser] = await prisma.$transaction([
      prisma.emailVerificationOtp.update({
        where: { id: otpId },
        data: { consumedAt: verifiedAt },
      }),
      prisma.emailVerificationOtp.updateMany({
        where: { userId, consumedAt: null },
        data: { consumedAt: verifiedAt },
      }),
      prisma.user.update({
        where: { id: userId },
        data: {
          emailVerified: true,
          emailVerifiedAt: verifiedAt,
        },
        include: {
          userRoles: {
            include: { role: true },
          },
        },
      }),
    ]);

    return updatedUser;
  },

  createRefreshToken(data: { userId: string; tokenHash: string; expiresAt: Date }) {
    return prisma.refreshToken.create({ data });
  },

  findRefreshTokenByHash(tokenHash: string) {
    return prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            userRoles: {
              include: { role: true },
            },
          },
        },
      },
    });
  },

  async rotateRefreshToken(oldTokenId: string, nextToken: { userId: string; tokenHash: string; expiresAt: Date }) {
    return prisma.$transaction([
      prisma.refreshToken.update({
        where: { id: oldTokenId },
        data: { revokedAt: new Date() },
      }),
      prisma.refreshToken.create({
        data: nextToken,
      }),
    ]);
  },

  revokeRefreshTokenByHash(tokenHash: string, userId: string) {
    return prisma.refreshToken.updateMany({
      where: { tokenHash, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  revokeAllUserRefreshTokens(userId: string) {
    return prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  createPasswordResetToken(data: { userId: string; tokenHash: string; expiresAt: Date }) {
    return prisma.passwordResetToken.create({ data });
  },

  findPasswordResetTokenByHash(tokenHash: string) {
    return prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });
  },

  async completePasswordReset(resetTokenId: string, userId: string, newPasswordHash: string) {
    return prisma.$transaction([
      prisma.user.update({
        where: { id: userId },
        data: { passwordHash: newPasswordHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: resetTokenId },
        data: { usedAt: new Date() },
      }),
      prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  },
};

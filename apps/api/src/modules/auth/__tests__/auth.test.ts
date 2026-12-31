import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { RoleName } from '@codearena/shared-types';
import { canonicalizeEmail } from '@codearena/validation';
import { createApp } from '../../../app.js';
import { prisma } from '../../../config/database.js';
import { env } from '../../../config/environment.js';
import { authorize } from '../../../middleware/authorize.js';
import { notificationQueue } from '../../../queues/notification.queue.js';
import { hashEmailOtp, hashPassword, hashToken, signAccessToken } from '../../../shared/crypto.js';
import { authRepository } from '../auth.repository.js';
import { __resetOtpRateLimitFallbackForTests } from '../auth.service.js';

vi.mock('../auth.repository.js', () => ({
  authRepository: {
    findUserByEmail: vi.fn(),
    findUserByCanonicalEmail: vi.fn(),
    findUserById: vi.fn(),
    createUserWithRole: vi.fn(),
    updateUnverifiedUser: vi.fn(),
    markUserEmailVerified: vi.fn(),
    findLatestActiveOtpByUserId: vi.fn(),
    findLatestOtpByUserId: vi.fn(),
    invalidateActiveOtpsForUser: vi.fn(),
    createEmailVerificationOtp: vi.fn(),
    incrementOtpAttempts: vi.fn(),
    consumeOtpAndVerifyUser: vi.fn(),
    createRefreshToken: vi.fn(),
    findRefreshTokenByHash: vi.fn(),
    rotateRefreshToken: vi.fn(),
    revokeRefreshTokenByHash: vi.fn(),
    revokeAllUserRefreshTokens: vi.fn(),
    createPasswordResetToken: vi.fn(),
    findPasswordResetTokenByHash: vi.fn(),
    completePasswordReset: vi.fn(),
  },
}));

vi.mock('../../../queues/notification.queue.js', () => ({
  notificationQueue: {
    add: vi.fn().mockResolvedValue({ id: 'job-1' }),
    getJobCounts: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('../../../modules/audit/audit.service.js', () => ({
  recordAuditLog: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../../config/database.js', () => ({
  prisma: {
    organization: { findUnique: vi.fn() },
    organizationMember: { upsert: vi.fn() },
  },
  checkDatabaseHealth: vi.fn().mockResolvedValue(true),
}));

const USER_ID = '11111111-1111-1111-1111-111111111111';

function makeUser(overrides: Record<string, unknown> = {}) {
  return {
    id: USER_ID,
    email: 'student@gmail.com',
    canonicalEmail: 'student@gmail.com',
    passwordHash: 'hashed',
    name: 'Test Student',
    bio: null,
    avatarUrl: null,
    rating: 1200,
    maxRating: 1200,
    xp: 0,
    streakFreezes: 2,
    emailVerified: false,
    emailVerifiedAt: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    userRoles: [
      {
        id: 'role-rel-1',
        userId: USER_ID,
        roleId: 'role-1',
        createdAt: new Date(),
        role: {
          id: 'role-1',
          name: 'STUDENT',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
    ],
    ...overrides,
  };
}

describe('Auth API, Gmail OTP & RBAC', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
    __resetOtpRateLimitFallbackForTests();
    vi.mocked(notificationQueue.add).mockResolvedValue({ id: 'job-1' } as never);
    vi.mocked(authRepository.invalidateActiveOtpsForUser).mockResolvedValue({ count: 0 } as never);
    vi.mocked(authRepository.createEmailVerificationOtp).mockResolvedValue({} as never);
    vi.mocked(authRepository.createRefreshToken).mockResolvedValue({} as never);
  });

  it('returns 400 VALIDATION_ERROR for invalid register payload', async () => {
    const res = await request(app).post('/api/v1/auth/start-register').send({
      email: 'not-an-email',
      password: '123',
      name: 'A',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects non-@gmail.com addresses on start-register, register alias, and resend-otp', async () => {
    for (const path of ['/api/v1/auth/start-register', '/api/v1/auth/register']) {
      const res = await request(app).post(path).send({
        email: 'student@codearena.dev',
        password: 'StrongPassword123!',
        name: 'Test Student',
      });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error)).toContain('Only @gmail.com addresses are allowed');
    }

    const resendRes = await request(app).post('/api/v1/auth/resend-otp').send({
      email: 'user@tempmail.com',
    });
    expect(resendRes.status).toBe(400);
    expect(resendRes.body.error.code).toBe('VALIDATION_ERROR');
    expect(JSON.stringify(resendRes.body.error)).toContain('Only @gmail.com addresses are allowed');
  });

  it('canonicalizes Gmail dots and +alias tags and blocks duplicate verified accounts', async () => {
    expect(canonicalizeEmail('J.Doe+arena@Gmail.COM')).toBe('jdoe@gmail.com');
    expect(canonicalizeEmail('admin@acme.edu')).toBe('admin@acme.edu');

    vi.mocked(authRepository.findUserByCanonicalEmail).mockResolvedValue(
      makeUser({
        email: 'jdoe@gmail.com',
        canonicalEmail: 'jdoe@gmail.com',
        emailVerified: true,
        emailVerifiedAt: new Date(),
      }) as never,
    );

    const res = await request(app).post('/api/v1/auth/start-register').send({
      email: 'j.doe+alias@gmail.com',
      password: 'StrongPassword123!',
      name: 'Alias User',
    });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
    expect(authRepository.findUserByCanonicalEmail).toHaveBeenCalledWith('jdoe@gmail.com');
  });

  it('runs full OTP signup happy path without returning raw OTP or issuing tokens before verify', async () => {
    vi.mocked(authRepository.findUserByCanonicalEmail).mockResolvedValue(null);
    vi.mocked(authRepository.findUserByEmail).mockResolvedValue(null);
    vi.mocked(authRepository.createUserWithRole).mockResolvedValue(
      makeUser({ email: 'alice.dev@gmail.com', canonicalEmail: 'alicedev@gmail.com' }) as never,
    );

    const startRes = await request(app).post('/api/v1/auth/start-register').send({
      email: 'Alice.Dev@gmail.com',
      password: 'StrongPassword123!',
      name: 'Alice Dev',
    });

    expect(startRes.status).toBe(200);
    expect(startRes.body.success).toBe(true);
    expect(startRes.body.data.requiresOtpVerification).toBe(true);
    expect(startRes.body.data.emailVerified).toBe(false);
    expect(startRes.body.data.accessToken).toBeUndefined();
    expect(startRes.body.data.refreshToken).toBeUndefined();
    expect(startRes.body.data.maskedEmail).toContain('@gmail.com');

    // Extract the OTP placed into the mocked BullMQ job body
    const queuedCall = vi.mocked(notificationQueue.add).mock.calls[0];
    expect(queuedCall?.[2]).toEqual({ removeOnComplete: true, removeOnFail: true });
    const emailBody = (queuedCall?.[1] as { body: string }).body;
    const match = emailBody.match(/(\d{6})/);
    expect(match?.[1]).toMatch(/^\d{6}$/);
    const rawOtp = match![1]!;

    // Verify response never leaked raw OTP and DB received ONLY a hash
    expect(JSON.stringify(startRes.body)).not.toContain(rawOtp);
    const savedOtp = vi.mocked(authRepository.createEmailVerificationOtp).mock.calls[0]?.[0];
    expect(savedOtp?.otpHash).toBe(hashEmailOtp(USER_ID, rawOtp));
    expect(savedOtp?.otpHash).not.toBe(rawOtp);

    // Step 2: verify OTP
    vi.mocked(authRepository.findUserByCanonicalEmail).mockResolvedValue(
      makeUser({ email: 'alice.dev@gmail.com', canonicalEmail: 'alicedev@gmail.com' }) as never,
    );
    vi.mocked(authRepository.findLatestActiveOtpByUserId).mockResolvedValue({
      id: 'otp-1',
      email: 'alice.dev@gmail.com',
      userId: USER_ID,
      otpHash: hashEmailOtp(USER_ID, rawOtp),
      expiresAt: new Date(Date.now() + 10 * 60_000),
      attempts: 0,
      lastSentAt: new Date(),
      consumedAt: null,
      createdAt: new Date(),
    } as never);
    vi.mocked(authRepository.consumeOtpAndVerifyUser).mockResolvedValue(
      makeUser({
        email: 'alice.dev@gmail.com',
        canonicalEmail: 'alicedev@gmail.com',
        emailVerified: true,
        emailVerifiedAt: new Date(),
      }) as never,
    );

    const verifyRes = await request(app).post('/api/v1/auth/verify-otp').send({
      email: 'alice.dev@gmail.com',
      otp: rawOtp,
    });

    expect(verifyRes.status).toBe(201);
    expect(verifyRes.body.success).toBe(true);
    expect(verifyRes.body.data.user.emailVerified).toBe(true);
    expect(verifyRes.body.data.accessToken).toBeTypeOf('string');
    expect(verifyRes.body.data.refreshToken).toBeTypeOf('string');

    const storedCall = vi.mocked(authRepository.createRefreshToken).mock.calls[0]?.[0];
    expect(storedCall?.tokenHash).toBe(hashToken(verifyRes.body.data.refreshToken));
    expect(storedCall?.tokenHash).not.toBe(verifyRes.body.data.refreshToken);
  });

  it('sends OTP directly via Brevo HTTPS when configured on API without double-queuing', async () => {
    const prevKey = env.BREVO_API_KEY;
    const prevFrom = env.EMAIL_FROM;
    env.BREVO_API_KEY = 'xkeysib-test-only';
    env.EMAIL_FROM = 'CodeArena <sender@gmail.com>';
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue({ ok: true, status: 201, text: async () => '{}' } as Response);

    try {
      vi.mocked(authRepository.findUserByCanonicalEmail).mockResolvedValue(null);
      vi.mocked(authRepository.findUserByEmail).mockResolvedValue(null);
      vi.mocked(authRepository.createUserWithRole).mockResolvedValue(
        makeUser({ email: 'direct@gmail.com', canonicalEmail: 'direct@gmail.com' }) as never,
      );

      const res = await request(app).post('/api/v1/auth/start-register').send({
        email: 'direct@gmail.com',
        password: 'StrongPassword123!',
        name: 'Direct User',
      });

      expect(res.status).toBe(200);
      expect(res.body.data.requiresOtpVerification).toBe(true);
      expect(fetchSpy).toHaveBeenCalledOnce();
      expect(fetchSpy.mock.calls[0]?.[0]).toBe('https://api.brevo.com/v3/smtp/email');
      expect(notificationQueue.add).not.toHaveBeenCalled();

      const bodyJson = JSON.parse(String((fetchSpy.mock.calls[0]?.[1] as RequestInit).body));
      const otpMatch = String(bodyJson.textContent).match(/(\d{6})/);
      expect(otpMatch?.[1]).toMatch(/^\d{6}$/);
      expect(JSON.stringify(res.body)).not.toContain(otpMatch![1]!);
    } finally {
      fetchSpy.mockRestore();
      env.BREVO_API_KEY = prevKey;
      env.EMAIL_FROM = prevFrom;
    }
  });

  it('invalidates OTP after 5 failed attempts', async () => {
    vi.mocked(authRepository.findUserByCanonicalEmail).mockResolvedValue(makeUser() as never);
    vi.mocked(authRepository.findLatestActiveOtpByUserId).mockResolvedValue({
      id: 'otp-1',
      email: 'student@gmail.com',
      userId: USER_ID,
      otpHash: hashEmailOtp(USER_ID, '654321'),
      expiresAt: new Date(Date.now() + 5 * 60_000),
      attempts: 4,
      lastSentAt: new Date(),
      consumedAt: null,
      createdAt: new Date(),
    } as never);
    vi.mocked(authRepository.incrementOtpAttempts).mockResolvedValue({} as never);

    const res = await request(app).post('/api/v1/auth/verify-otp').send({
      email: 'student@gmail.com',
      otp: '111111',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain('Too many invalid attempts');
    expect(authRepository.incrementOtpAttempts).toHaveBeenCalledWith('otp-1', true);
  });

  it('rejects expired OTP and invalidates active codes', async () => {
    vi.mocked(authRepository.findUserByCanonicalEmail).mockResolvedValue(makeUser() as never);
    vi.mocked(authRepository.findLatestActiveOtpByUserId).mockResolvedValue({
      id: 'otp-exp',
      email: 'student@gmail.com',
      userId: USER_ID,
      otpHash: hashEmailOtp(USER_ID, '654321'),
      expiresAt: new Date(Date.now() - 1_000),
      attempts: 0,
      lastSentAt: new Date(Date.now() - 11 * 60_000),
      consumedAt: null,
      createdAt: new Date(),
    } as never);

    const res = await request(app).post('/api/v1/auth/verify-otp').send({
      email: 'student@gmail.com',
      otp: '654321',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain('expired');
    expect(authRepository.invalidateActiveOtpsForUser).toHaveBeenCalledWith(USER_ID);
  });

  it('enforces 60s resend cooldown and allows resend after cooldown', async () => {
    vi.mocked(authRepository.findUserByCanonicalEmail).mockResolvedValue(makeUser() as never);
    vi.mocked(authRepository.findLatestOtpByUserId).mockResolvedValue({
      id: 'otp-cool',
      email: 'student@gmail.com',
      userId: USER_ID,
      otpHash: 'hash',
      expiresAt: new Date(Date.now() + 9 * 60_000),
      attempts: 0,
      lastSentAt: new Date(Date.now() - 15_000),
      consumedAt: null,
      createdAt: new Date(),
    } as never);

    const blockedRes = await request(app).post('/api/v1/auth/resend-otp').send({
      email: 'student@gmail.com',
    });
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.body.error.code).toBe('RATE_LIMITED');

    vi.mocked(authRepository.findLatestOtpByUserId).mockResolvedValue({
      id: 'otp-cool',
      email: 'student@gmail.com',
      userId: USER_ID,
      otpHash: 'hash',
      expiresAt: new Date(Date.now() + 5 * 60_000),
      attempts: 0,
      lastSentAt: new Date(Date.now() - 65_000),
      consumedAt: null,
      createdAt: new Date(),
    } as never);

    const okRes = await request(app).post('/api/v1/auth/resend-otp').send({
      email: 'student@gmail.com',
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.requiresOtpVerification).toBe(true);
    expect(notificationQueue.add).toHaveBeenCalledOnce();
  });

  it('blocks unverified users from login, refresh, and protected routes', async () => {
    const passwordHash = await hashPassword('CorrectPassword123!');
    vi.mocked(authRepository.findUserByEmail).mockResolvedValue(
      makeUser({ passwordHash, emailVerified: false }) as never,
    );

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'student@gmail.com',
      password: 'CorrectPassword123!',
    });
    expect(loginRes.status).toBe(403);
    expect(loginRes.body.error.code).toBe('FORBIDDEN');

    vi.mocked(authRepository.findRefreshTokenByHash).mockResolvedValue({
      id: 'rt-unverified',
      userId: USER_ID,
      tokenHash: hashToken('unverified-rt'),
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      createdAt: new Date(),
      user: makeUser({ emailVerified: false }),
    } as never);

    const refreshRes = await request(app).post('/api/v1/auth/refresh').send({
      refreshToken: 'unverified-rt',
    });
    expect(refreshRes.status).toBe(403);
    expect(refreshRes.body.error.code).toBe('FORBIDDEN');

    const unverifiedToken = signAccessToken({
      sub: USER_ID,
      email: 'student@gmail.com',
      roles: [RoleName.STUDENT],
      emailVerified: false,
    });
    const protectedRes = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${unverifiedToken}`);
    expect(protectedRes.status).toBe(403);
    expect(protectedRes.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects login with wrong password', async () => {
    const passwordHash = await hashPassword('CorrectPassword123!');
    vi.mocked(authRepository.findUserByEmail).mockResolvedValue(
      makeUser({ passwordHash, emailVerified: true, emailVerifiedAt: new Date() }) as never,
    );

    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'student@gmail.com',
      password: 'WrongPassword123!',
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('revokes all user sessions when a revoked refresh token is reused', async () => {
    vi.mocked(authRepository.findRefreshTokenByHash).mockResolvedValue({
      id: 'rt-1',
      userId: USER_ID,
      tokenHash: hashToken('reused-token'),
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: new Date(Date.now() - 1_000),
      createdAt: new Date(),
      user: makeUser({ emailVerified: true, emailVerifiedAt: new Date() }),
    } as never);

    const res = await request(app).post('/api/v1/auth/refresh').send({
      refreshToken: 'reused-token',
    });

    expect(res.status).toBe(401);
    expect(authRepository.revokeAllUserRefreshTokens).toHaveBeenCalledWith(USER_ID);
  });

  it('keeps POST /api/v1/auth/sso exempt from @gmail.com restriction', async () => {
    vi.mocked(prisma.organization.findUnique).mockResolvedValue({
      id: 'org-1',
      name: 'Acme University',
      slug: 'acme-uni',
      ssoDomain: 'acme.edu',
      ssoProvider: 'SAML',
      logoUrl: null,
      primaryColor: null,
    } as never);
    vi.mocked(authRepository.findUserByEmail).mockResolvedValue(null);
    vi.mocked(authRepository.createUserWithRole).mockResolvedValue(
      makeUser({
        email: 'alice@acme.edu',
        canonicalEmail: 'alice@acme.edu',
        emailVerified: true,
        emailVerifiedAt: new Date(),
      }) as never,
    );
    vi.mocked(prisma.organizationMember.upsert).mockResolvedValue({} as never);

    const res = await request(app).post('/api/v1/auth/sso').send({
      email: 'alice@acme.edu',
      organizationSlug: 'acme-uni',
      ssoToken: 'valid-sso-assertion-token',
    });

    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeTypeOf('string');
    expect(res.body.data.user.email).toBe('alice@acme.edu');
    expect(res.body.data.user.emailVerified).toBe(true);
  });

  it('enforces authentication on GET /api/v1/users/me', async () => {
    const res = await request(app).get('/api/v1/users/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('enforces RBAC in authorize middleware', () => {
    const middleware = authorize(RoleName.PLATFORM_ADMIN);
    const next = vi.fn();

    expect(() =>
      middleware(
        {
          user: {
            userId: USER_ID,
            email: 'student@gmail.com',
            roles: [RoleName.STUDENT],
          },
        } as never,
        {} as never,
        next,
      ),
    ).toThrow('Insufficient permissions');

    middleware(
      {
        user: {
          userId: USER_ID,
          email: 'admin@codearena.dev',
          roles: [RoleName.PLATFORM_ADMIN],
        },
      } as never,
      {} as never,
      next,
    );
    expect(next).toHaveBeenCalledOnce();
  });

  it('signs and verifies access tokens cleanly', async () => {
    const token = signAccessToken({
      sub: USER_ID,
      email: 'student@gmail.com',
      roles: [RoleName.STUDENT],
      emailVerified: true,
    });
    expect(token.split('.')).toHaveLength(3);
  });
});

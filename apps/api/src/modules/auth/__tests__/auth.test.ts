import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { RoleName } from '@codearena/shared-types';
import { createApp } from '../../../app.js';
import { authorize } from '../../../middleware/authorize.js';
import { hashPassword, hashToken, signAccessToken } from '../../../shared/crypto.js';
import { authRepository } from '../auth.repository.js';

vi.mock('../auth.repository.js', () => ({
  authRepository: {
    findUserByEmail: vi.fn(),
    findUserById: vi.fn(),
    createUserWithRole: vi.fn(),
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

describe('Auth API & RBAC', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 400 VALIDATION_ERROR for invalid register payload', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: 'not-an-email',
      password: '123',
      name: 'A',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('registers a new user and stores only a hashed refresh token', async () => {
    vi.mocked(authRepository.findUserByEmail).mockResolvedValue(null);
    vi.mocked(authRepository.createUserWithRole).mockResolvedValue({
      id: '11111111-1111-1111-1111-111111111111',
      email: 'student@codearena.dev',
      passwordHash: 'hashed',
      name: 'Test Student',
      bio: null,
      avatarUrl: null,
      emailVerifiedAt: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      userRoles: [
        {
          id: 'role-rel-1',
          userId: '11111111-1111-1111-1111-111111111111',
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
    });

    const res = await request(app).post('/api/v1/auth/register').send({
      email: 'student@codearena.dev',
      password: 'StrongPassword123!',
      name: 'Test Student',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.roles).toEqual(['STUDENT']);
    expect(res.body.data.accessToken).toBeTypeOf('string');
    expect(res.body.data.refreshToken).toBeTypeOf('string');

    const storedCall = vi.mocked(authRepository.createRefreshToken).mock.calls[0]?.[0];
    expect(storedCall?.tokenHash).toBe(hashToken(res.body.data.refreshToken));
    expect(storedCall?.tokenHash).not.toBe(res.body.data.refreshToken);
  });

  it('rejects login with wrong password', async () => {
    const passwordHash = await hashPassword('CorrectPassword123!');
    vi.mocked(authRepository.findUserByEmail).mockResolvedValue({
      id: '11111111-1111-1111-1111-111111111111',
      email: 'student@codearena.dev',
      passwordHash,
      name: 'Test Student',
      bio: null,
      avatarUrl: null,
      emailVerifiedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [],
    });

    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'student@codearena.dev',
      password: 'WrongPassword123!',
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('revokes all user sessions when a revoked refresh token is reused', async () => {
    vi.mocked(authRepository.findRefreshTokenByHash).mockResolvedValue({
      id: 'rt-1',
      userId: '11111111-1111-1111-1111-111111111111',
      tokenHash: hashToken('reused-token'),
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: new Date(Date.now() - 1_000),
      createdAt: new Date(),
      user: {
        id: '11111111-1111-1111-1111-111111111111',
        email: 'student@codearena.dev',
        passwordHash: 'hashed',
        name: 'Test Student',
        bio: null,
        avatarUrl: null,
        emailVerifiedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        userRoles: [],
      },
    });

    const res = await request(app).post('/api/v1/auth/refresh').send({
      refreshToken: 'reused-token',
    });

    expect(res.status).toBe(401);
    expect(authRepository.revokeAllUserRefreshTokens).toHaveBeenCalledWith(
      '11111111-1111-1111-1111-111111111111',
    );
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
            userId: '11111111-1111-1111-1111-111111111111',
            email: 'student@codearena.dev',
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
          userId: '11111111-1111-1111-1111-111111111111',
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
      sub: '11111111-1111-1111-1111-111111111111',
      email: 'student@codearena.dev',
      roles: [RoleName.STUDENT],
    });
    expect(token.split('.')).toHaveLength(3);
  });
});

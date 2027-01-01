import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { RoleName } from '@codearena/shared-types';
import { handleSchema } from '@codearena/validation';
import { createApp } from '../../../app.js';
import { signAccessToken } from '../../../shared/crypto.js';
import { analyticsService } from '../../analytics/analytics.service.js';
import { usersRepository } from '../users.repository.js';

vi.mock('../users.repository.js', () => ({
  usersRepository: {
    findById: vi.fn(),
    findByHandle: vi.fn(),
    updateById: vi.fn(),
    updateHandleById: vi.fn(),
    getRatingHistory: vi.fn(),
    getEducatorStatsRaw: vi.fn(),
    getSubmissionCountsForProblemsAndStudents: vi.fn(),
  },
}));

vi.mock('../../analytics/analytics.service.js', () => ({
  analyticsService: {
    getDashboard: vi.fn(),
    getActivity: vi.fn(),
    getAchievements: vi.fn(),
    getTopics: vi.fn(),
  },
}));

const USER_ID = '11111111-1111-1111-1111-111111111111';

function makeUser(overrides: Record<string, unknown> = {}) {
  return {
    id: USER_ID,
    email: 'abhishek@gmail.com',
    name: 'Abhishek Kumar',
    handle: null,
    handleUpdatedAt: null,
    bio: null,
    avatarUrl: null,
    githubUrl: null,
    linkedinUrl: null,
    preferredLanguage: 'typescript',
    rating: 1350,
    maxRating: 1400,
    emailVerified: true,
    emailVerifiedAt: new Date('2026-01-01T00:00:00.000Z'),
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    userRoles: [
      {
        id: 'ur-1',
        userId: USER_ID,
        roleId: 'r-1',
        createdAt: new Date(),
        role: { id: 'r-1', name: RoleName.STUDENT, createdAt: new Date(), updatedAt: new Date() },
      },
    ],
    ...overrides,
  };
}

describe('Custom Vanity Handles', () => {
  const app = createApp();
  const token = signAccessToken({
    sub: USER_ID,
    email: 'abhishek@gmail.com',
    roles: [RoleName.STUDENT],
    emailVerified: true,
  });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(analyticsService.getDashboard).mockResolvedValue({
      totalSolved: 12,
      easySolved: 8,
      mediumSolved: 4,
      hardSolved: 0,
      totalSubmissions: 15,
      acceptedSubmissions: 12,
      acceptanceRate: 80,
      currentStreak: 3,
      longestStreak: 5,
    });
    vi.mocked(analyticsService.getActivity).mockResolvedValue([]);
    vi.mocked(analyticsService.getAchievements).mockResolvedValue([]);
    vi.mocked(usersRepository.getRatingHistory).mockResolvedValue([]);
  });

  it('validates handle format strictly and blocks reserved/UUID strings', () => {
    expect(handleSchema.safeParse('abhishek_01').success).toBe(true);
    expect(handleSchema.safeParse('Abhi-Dev').data).toBe('abhi-dev');

    // Invalid formats
    expect(handleSchema.safeParse('ab').success).toBe(false);
    expect(handleSchema.safeParse('a'.repeat(21)).success).toBe(false);
    expect(handleSchema.safeParse('-abhi').success).toBe(false);
    expect(handleSchema.safeParse('abhi-').success).toBe(false);
    expect(handleSchema.safeParse('_abhi').success).toBe(false);
    expect(handleSchema.safeParse('abhi_').success).toBe(false);
    expect(handleSchema.safeParse('abhi.dev').success).toBe(false);
    expect(handleSchema.safeParse(USER_ID).success).toBe(false);

    // Reserved handles
    for (const word of ['admin', 'api', 'codearena', 'profile', 'u']) {
      expect(handleSchema.safeParse(word).success).toBe(false);
    }
  });

  it('reports handle availability accurately on GET /api/v1/users/check-handle', async () => {
    vi.mocked(usersRepository.findByHandle).mockResolvedValue(null);
    const avail = await request(app).get('/api/v1/users/check-handle?handle=AbhiDev');
    expect(avail.status).toBe(200);
    expect(avail.body.data).toEqual({ handle: 'abhidev', available: true });

    const reserved = await request(app).get('/api/v1/users/check-handle?handle=admin');
    expect(reserved.body.data).toEqual({ handle: 'admin', available: false, reason: 'RESERVED' });

    const invalid = await request(app).get('/api/v1/users/check-handle?handle=abhi-');
    expect(invalid.body.data).toEqual({
      handle: 'abhi-',
      available: false,
      reason: 'INVALID_FORMAT',
    });

    vi.mocked(usersRepository.findByHandle).mockResolvedValue(
      makeUser({ id: '99999999-9999-9999-9999-999999999999', handle: 'taken_user' }) as never,
    );
    const taken = await request(app).get('/api/v1/users/check-handle?handle=Taken_User');
    expect(taken.body.data).toEqual({ handle: 'taken_user', available: false, reason: 'TAKEN' });
  });

  it('allows first-time claim, enforces 30-day cooldown, allows change after 30 days, and maps P2002 to 409', async () => {
    // First-time claim succeeds immediately
    vi.mocked(usersRepository.findById).mockResolvedValue(makeUser() as never);
    vi.mocked(usersRepository.updateHandleById).mockResolvedValue(
      makeUser({ handle: 'abhishek', handleUpdatedAt: new Date() }) as never,
    );
    const first = await request(app)
      .patch('/api/v1/users/me/handle')
      .set('Authorization', `Bearer ${token}`)
      .send({ handle: 'Abhishek' });
    expect(first.status).toBe(200);
    expect(first.body.data.handle).toBe('abhishek');

    // Second change within 30 days rejected with 429
    vi.mocked(usersRepository.findById).mockResolvedValue(
      makeUser({
        handle: 'abhishek',
        handleUpdatedAt: new Date(Date.now() - 5 * 86_400_000),
      }) as never,
    );
    const blocked = await request(app)
      .patch('/api/v1/users/me/handle')
      .set('Authorization', `Bearer ${token}`)
      .send({ handle: 'abhishek2' });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');

    // Change after 30 days succeeds
    vi.mocked(usersRepository.findById).mockResolvedValue(
      makeUser({
        handle: 'abhishek',
        handleUpdatedAt: new Date(Date.now() - 31 * 86_400_000),
      }) as never,
    );
    vi.mocked(usersRepository.updateHandleById).mockResolvedValue(
      makeUser({ handle: 'abhishek2', handleUpdatedAt: new Date() }) as never,
    );
    const ok = await request(app)
      .patch('/api/v1/users/me/handle')
      .set('Authorization', `Bearer ${token}`)
      .send({ handle: 'abhishek2' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.handle).toBe('abhishek2');

    // Race condition P2002 returns 409 CONFLICT
    vi.mocked(usersRepository.updateHandleById).mockRejectedValue({ code: 'P2002' });
    const conflict = await request(app)
      .patch('/api/v1/users/me/handle')
      .set('Authorization', `Bearer ${token}`)
      .send({ handle: 'race_handle' });
    expect(conflict.status).toBe(409);
    expect(conflict.body.error.code).toBe('CONFLICT');
  });

  it('resolves public portfolio by case-insensitive handle and UUID fallback without leaking email', async () => {
    vi.mocked(usersRepository.findByHandle).mockResolvedValue(
      makeUser({ handle: 'abhishek' }) as never,
    );
    const byHandle = await request(app).get('/api/v1/users/Abhishek/portfolio');
    expect(byHandle.status).toBe(200);
    expect(byHandle.body.data.handle).toBe('abhishek');
    expect(byHandle.body.data.email).toBeUndefined();
    expect(usersRepository.findByHandle).toHaveBeenCalledWith('abhishek');

    vi.mocked(usersRepository.findById).mockResolvedValue(
      makeUser({ handle: 'abhishek' }) as never,
    );
    const byUuid = await request(app).get(`/api/v1/users/${USER_ID}/portfolio`);
    expect(byUuid.status).toBe(200);
    expect(byUuid.body.data.handle).toBe('abhishek');
    expect(byUuid.body.data.email).toBeUndefined();
    expect(usersRepository.findById).toHaveBeenCalledWith(USER_ID);
  });
});

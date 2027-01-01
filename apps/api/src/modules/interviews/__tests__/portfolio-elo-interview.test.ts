import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { Language, RoleName } from '@codearena/shared-types';
import { createApp } from '../../../app.js';
import { signAccessToken } from '../../../shared/crypto.js';
import { analyticsService } from '../../analytics/analytics.service.js';
import { auditRepository } from '../../audit/audit.repository.js';
import { contestsRepository } from '../../contests/contests.repository.js';
import { usersRepository } from '../../users/users.repository.js';
import { interviewsRepository } from '../interviews.repository.js';

vi.mock('../../audit/audit.repository.js', () => ({
  auditRepository: {
    create: vi.fn(),
    list: vi.fn(),
  },
}));

vi.mock('../../users/users.repository.js', () => ({
  usersRepository: {
    findById: vi.fn(),
    updateById: vi.fn(),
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

vi.mock('../../contests/contests.repository.js', () => ({
  contestsRepository: {
    list: vi.fn(),
    findByIdOrSlug: vi.fn(),
    findRegistration: vi.fn(),
    registerParticipant: vi.fn(),
    getLeaderboard: vi.fn(),
    createContest: vi.fn(),
    applyEloRatings: vi.fn(),
  },
}));

vi.mock('../interviews.repository.js', () => ({
  interviewsRepository: {
    createRoom: vi.fn(),
    findByCode: vi.fn(),
    listByHost: vi.fn(),
    updateByCode: vi.fn(),
    endByCode: vi.fn(),
  },
}));

describe('Portfolio, ELO Ratings & Live Interview Rooms', () => {
  const app = createApp();
  const hostId = '11111111-1111-1111-1111-111111111111';
  const candidateId = '22222222-2222-2222-2222-222222222222';
  const contestId = '33333333-3333-3333-3333-333333333333';

  const teacherToken = signAccessToken({
    sub: hostId,
    email: 'teacher@acme.com',
    roles: [RoleName.TEACHER],
  });

  const studentToken = signAccessToken({
    sub: candidateId,
    email: 'student@acme.com',
    roles: [RoleName.STUDENT],
  });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auditRepository.create).mockResolvedValue({} as never);
  });

  it('serves public portfolio without requiring authentication', async () => {
    vi.mocked(usersRepository.findById).mockResolvedValue({
      id: candidateId,
      email: 'student@acme.com',
      passwordHash: 'hash',
      name: 'Alice Coder',
      bio: 'Systems & Algorithms',
      avatarUrl: null,
      githubUrl: 'https://github.com/alice',
      linkedinUrl: 'https://linkedin.com/in/alice',
      preferredLanguage: 'typescript',
      rating: 1640,
      maxRating: 1680,
      emailVerifiedAt: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      userRoles: [{ role: { id: 'r1', name: RoleName.STUDENT, createdAt: new Date(), updatedAt: new Date() } }],
    } as never);

    vi.mocked(analyticsService.getDashboard).mockResolvedValue({
      totalSolved: 42,
      easySolved: 20,
      mediumSolved: 18,
      hardSolved: 4,
      totalSubmissions: 60,
      acceptedSubmissions: 45,
      acceptanceRate: 75,
      currentStreak: 5,
      longestStreak: 12,
    });
    vi.mocked(analyticsService.getActivity).mockResolvedValue([]);
    vi.mocked(analyticsService.getAchievements).mockResolvedValue([]);
    vi.mocked(usersRepository.getRatingHistory).mockResolvedValue([
      {
        id: 'cp-1',
        contestId,
        userId: candidateId,
        score: 300,
        solvedCount: 3,
        penaltyMinutes: 45,
        ratingBefore: 1580,
        ratingAfter: 1640,
        ratingDelta: 60,
        registeredAt: new Date(),
        contest: { id: contestId, title: 'Weekly Round #1', endsAt: new Date('2026-02-01T00:00:00.000Z') },
      },
    ]);

    const res = await request(app).get(`/api/v1/users/${candidateId}/portfolio`);

    expect(res.status).toBe(200);
    expect(res.body.data.rankTitle).toBe('Expert');
    expect(res.body.data.rating).toBe(1640);
    expect(res.body.data.ratingHistory).toHaveLength(1);
    expect(res.body.data.githubUrl).toBe('https://github.com/alice');
    expect(res.body.data.linkedinUrl).toBe('https://linkedin.com/in/alice');
    expect(res.body.data.preferredLanguage).toBe('typescript');
    expect(res.body.data.educator).toBeUndefined();
    expect(res.body.data.email).toBeUndefined();
  });

  it('serves educator portfolio stats without leaking email or classroom joinCode', async () => {
    vi.mocked(usersRepository.findById).mockResolvedValue({
      id: hostId,
      email: 'prof@university.edu',
      passwordHash: 'hash',
      name: 'Prof. Sharma',
      bio: 'Algorithms & Competitive Programming',
      avatarUrl: null,
      githubUrl: 'https://github.com/profsharma',
      linkedinUrl: null,
      preferredLanguage: 'cpp',
      rating: 1700,
      maxRating: 1750,
      emailVerifiedAt: new Date(),
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      userRoles: [
        { role: { id: 'r2', name: RoleName.TEACHER, createdAt: new Date(), updatedAt: new Date() } },
      ],
    } as never);

    vi.mocked(analyticsService.getDashboard).mockResolvedValue({
      totalSolved: 15,
      easySolved: 10,
      mediumSolved: 5,
      hardSolved: 0,
      totalSubmissions: 20,
      acceptedSubmissions: 15,
      acceptanceRate: 75,
      currentStreak: 2,
      longestStreak: 4,
    });
    vi.mocked(analyticsService.getActivity).mockResolvedValue([]);
    vi.mocked(analyticsService.getAchievements).mockResolvedValue([]);
    vi.mocked(usersRepository.getRatingHistory).mockResolvedValue([]);
    vi.mocked(usersRepository.getEducatorStatsRaw).mockResolvedValue({
      classrooms: [
        {
          id: 'cls-1',
          name: 'CS-301 DSA',
          section: 'A',
          description: 'Core algorithms lab',
          requiresApproval: true,
          createdAt: new Date('2026-03-01T00:00:00.000Z'),
          members: [{ studentId: 's-1' }, { studentId: 's-2' }],
          assignments: [
            {
              problemId: 'p-1',
              createdAt: new Date('2026-03-02T00:00:00.000Z'),
              problem: {
                id: 'p-1',
                difficulty: 'MEDIUM',
                problemTags: [{ tag: { name: 'Graphs', slug: 'graphs' } }],
              },
            },
          ],
          _count: { notes: 2, announcements: 1 },
        },
      ],
      notesCount: 2,
      announcementsCount: 1,
      reviewsCount: 4,
      interviewsCount: 1,
      activityDates: [new Date('2026-03-02T00:00:00.000Z')],
    } as never);
    vi.mocked(usersRepository.getSubmissionCountsForProblemsAndStudents).mockResolvedValue({
      total: 10,
      accepted: 7,
    });

    const res = await request(app).get(`/api/v1/users/${hostId}/portfolio`);

    expect(res.status).toBe(200);
    expect(res.body.data.email).toBeUndefined();
    expect(res.body.data.educator).toBeDefined();
    expect(res.body.data.educator.studentsTaught).toBe(2);
    expect(res.body.data.educator.activeClassroomsCount).toBe(1);
    expect(res.body.data.educator.assignmentsCount).toBe(1);
    expect(res.body.data.educator.notesCount).toBe(2);
    expect(res.body.data.educator.reviewsCompleted).toBe(4);
    expect(res.body.data.educator.interviewsHosted).toBe(1);
    expect(res.body.data.educator.studentAcceptanceRate).toBe(70);
    expect(res.body.data.educator.assignedDifficulty).toEqual({
      total: 1,
      easy: 0,
      medium: 1,
      hard: 0,
    });
    expect(res.body.data.educator.teachingDomains[0]).toEqual({
      name: 'Graphs',
      slug: 'graphs',
      count: 1,
      percent: 100,
    });
    expect(res.body.data.educator.classrooms[0].joinCode).toBeUndefined();
    expect(res.body.data.educator.classrooms[0].isJoinLocked).toBeUndefined();
  });

  it('computes and applies pairwise ELO rating deltas when contest ends', async () => {
    const forbiddenRes = await request(app)
      .post(`/api/v1/contests/${contestId}/finalize-ratings`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(forbiddenRes.status).toBe(403);

    vi.mocked(contestsRepository.findByIdOrSlug).mockResolvedValue({
      id: contestId,
      title: 'Spring Contest',
      slug: 'spring-contest',
      description: '',
      startsAt: new Date(Date.now() - 7200_000),
      endsAt: new Date(Date.now() - 60_000),
      penaltyPerWrongMinutes: 10,
      ratingsFinalized: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      _count: { participants: 2 },
      participants: [],
      problems: [],
    } as never);

    vi.mocked(contestsRepository.getLeaderboard).mockResolvedValue([
      {
        id: 'p-1',
        contestId,
        userId: hostId,
        score: 200,
        solvedCount: 2,
        penaltyMinutes: 20,
        ratingBefore: null,
        ratingAfter: null,
        ratingDelta: null,
        registeredAt: new Date(),
        user: { id: hostId, name: 'Winner', rating: 1200, maxRating: 1200 },
      },
      {
        id: 'p-2',
        contestId,
        userId: candidateId,
        score: 100,
        solvedCount: 1,
        penaltyMinutes: 40,
        ratingBefore: null,
        ratingAfter: null,
        ratingDelta: null,
        registeredAt: new Date(),
        user: { id: candidateId, name: 'Second', rating: 1200, maxRating: 1200 },
      },
    ]);
    vi.mocked(contestsRepository.applyEloRatings).mockResolvedValue(undefined);

    const res = await request(app)
      .post(`/api/v1/contests/${contestId}/finalize-ratings`)
      .set('Authorization', `Bearer ${teacherToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.finalizedCount).toBe(2);
    expect(res.body.data.updates[0].ratingDelta).toBeGreaterThan(0);
    expect(res.body.data.updates[1].ratingDelta).toBeLessThan(0);
  });

  it('creates interview room and keeps private interviewer notes confidential from candidates', async () => {
    vi.mocked(interviewsRepository.createRoom).mockResolvedValue({
      id: 'room-1',
      code: 'ABCD1234',
      title: 'Backend Pair Screen',
      hostId,
      problemId: null,
      language: Language.CPP,
      sourceCode: '#include <iostream>',
      notes: '',
      status: 'ACTIVE',
      createdAt: new Date(),
      endedAt: null,
      host: { id: hostId, name: 'Interviewer' },
    });

    const createRes = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ title: 'Backend Pair Screen', language: Language.CPP });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.isHost).toBe(true);

    vi.mocked(interviewsRepository.findByCode).mockResolvedValue({
      id: 'room-1',
      code: 'ABCD1234',
      title: 'Backend Pair Screen',
      hostId,
      problemId: null,
      language: Language.CPP,
      sourceCode: '#include <iostream>',
      notes: 'Strong system thinking',
      status: 'ACTIVE',
      createdAt: new Date(),
      endedAt: null,
      host: { id: hostId, name: 'Interviewer' },
    });

    const candidateView = await request(app)
      .get('/api/v1/interviews/ABCD1234')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(candidateView.status).toBe(200);
    expect(candidateView.body.data.isHost).toBe(false);
    expect(candidateView.body.data.notes).toBeUndefined();

    const forbiddenNotesEdit = await request(app)
      .patch('/api/v1/interviews/ABCD1234')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ notes: 'Hacked' });

    expect(forbiddenNotesEdit.status).toBe(403);
  });
});

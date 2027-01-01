import type {
  AchievementItem,
  AiLearningPlanResponse,
  AiRecommendationItem,
  AiTextResponse,
  ApiErrorResponse,
  ApiResponse,
  ApiSuccessResponse,
  AssessmentAttemptData,
  AssessmentMcqPublic,
  AssessmentReportRow,
  AssessmentSummary,
  AuditLogItem,
  AuthResult,
  AuthTokens,
  ClassroomAnnouncement,
  ClassroomAssignmentItem,
  ClassroomDetail,
  ClassroomGradebookRow,
  ClassroomJoinRequestStatus,
  ClassroomNote,
  ClassroomRosterMember,
  ClassroomSummary,
  CodeSnapshotItem,
  ComplexityAnalysisResult,
  ContestDetail,
  ContestLeaderboardEntry,
  ContestSummary,
  DailyActivityItem,
  DailyChallengeData,
  DashboardAnalytics,
  Difficulty,
  DiscussionItem,
  DuelRoom,
  FinalizeNoteAttachmentRequest,
  GeneratedTestCase,
  HandleAvailabilityResponse,
  InterviewRoomData,
  Language,
  NoteAttachment,
  NoteAttachmentDownloadResponse,
  NoteUploadUrlRequest,
  NoteUploadUrlResponse,
  NotificationItem,
  OrganizationSummary,
  OrgWebhookSummary,
  PaginatedResult,
  PlagiarismMatch,
  ProblemDetail,
  ProblemSummary,
  PublicPortfolioData,
  QueuedSubmissionData,
  RatingHistoryEntry,
  RegisterStartRequest,
  RegisterStartResponse,
  ResendEmailOtpRequest,
  ResendEmailOtpResponse,
  RoleName,
  SkillMatrixRow,
  StreakStatusData,
  StudyTrackDetail,
  StudyTrackSummary,
  SubmissionBenchmarkData,
  SubmissionDetail,
  SubmissionReviewItem,
  SubmissionSummary,
  SubmissionTestResult,
  SystemMetricsData,
  TestCaseSample,
  TopicAnalyticsItem,
  UserProfile,
  UserStats,
  VerifyEmailOtpRequest,
} from '@codearena/shared-types';

export interface ApiClientConfig {
  baseUrl: string;
  getAccessToken?: () => string | null | Promise<string | null>;
  onUnauthorized?: () => Promise<string | null>;
}

export interface HealthStatus {
  status: 'ok' | 'degraded';
  timestamp: string;
  services: {
    postgres: 'up' | 'down';
    redis: 'up' | 'down';
  };
}

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown[];

  constructor(statusCode: number, error: ApiErrorResponse['error']) {
    super(error.message);
    this.statusCode = statusCode;
    this.code = error.code;
    this.details = error.details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export function createApiClient(config: ApiClientConfig) {
  async function executeFetch(path: string, init: RequestInit, token: string | null) {
    const headers = new Headers(init.headers);

    if (!headers.has('Content-Type') && init.body) {
      headers.set('Content-Type', 'application/json');
    }
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    return fetch(`${config.baseUrl.replace(/\/$/, '')}${path}`, {
      ...init,
      headers,
    });
  }

  async function request<T>(path: string, init: RequestInit = {}): Promise<ApiSuccessResponse<T>> {
    const token = config.getAccessToken ? await config.getAccessToken() : null;
    let response = await executeFetch(path, init, token);

    if (
      response.status === 401 &&
      config.onUnauthorized &&
      !path.startsWith('/api/v1/auth/refresh') &&
      !path.startsWith('/api/v1/auth/login')
    ) {
      const refreshedToken = await config.onUnauthorized();
      if (refreshedToken) {
        response = await executeFetch(path, init, refreshedToken);
      }
    }

    const body = (await response.json()) as ApiResponse<T>;
    if (!body.success) {
      throw new ApiClientError(response.status, body.error);
    }

    return body;
  }

  return {
    request,
    health: () => request<HealthStatus>('/api/v1/health'),
    auth: {
      startRegister: (input: RegisterStartRequest) =>
        request<RegisterStartResponse>('/api/v1/auth/start-register', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      verifyOtp: (input: VerifyEmailOtpRequest) =>
        request<AuthResult>('/api/v1/auth/verify-otp', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      resendOtp: (input: ResendEmailOtpRequest) =>
        request<ResendEmailOtpResponse>('/api/v1/auth/resend-otp', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      register: (input: RegisterStartRequest) =>
        request<RegisterStartResponse>('/api/v1/auth/register', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      login: (input: { email: string; password: string }) =>
        request<AuthResult>('/api/v1/auth/login', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      google: (input: { idToken: string; role?: RoleName }) =>
        request<AuthResult>('/api/v1/auth/google', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      refresh: (refreshToken: string) =>
        request<AuthTokens>('/api/v1/auth/refresh', {
          method: 'POST',
          body: JSON.stringify({ refreshToken }),
        }),
      logout: (input: { refreshToken?: string; allSessions?: boolean }) =>
        request<{ revoked: boolean }>('/api/v1/auth/logout', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
    },
    users: {
      getMe: () => request<UserProfile>('/api/v1/users/me'),
      updateMe: (input: {
        name?: string;
        bio?: string | null;
        avatarUrl?: string | null;
        githubUrl?: string | null;
        linkedinUrl?: string | null;
        preferredLanguage?: Language | null;
      }) =>
        request<UserProfile>('/api/v1/users/me', {
          method: 'PATCH',
          body: JSON.stringify(input),
        }),
      checkHandle: (handle: string) =>
        request<HandleAvailabilityResponse>(
          `/api/v1/users/check-handle?handle=${encodeURIComponent(handle)}`,
        ),
      updateHandle: (handle: string) =>
        request<UserProfile>('/api/v1/users/me/handle', {
          method: 'PATCH',
          body: JSON.stringify({ handle }),
        }),
      getStats: (userId: string) => request<UserStats>(`/api/v1/users/${userId}/stats`),
      getPortfolio: (idOrHandle: string) =>
        request<PublicPortfolioData>(
          `/api/v1/users/${encodeURIComponent(idOrHandle)}/portfolio`,
        ),
    },
    problems: {
      list: (query?: {
        page?: number;
        limit?: number;
        search?: string;
        difficulty?: Difficulty;
        topic?: string;
        bookmarked?: boolean;
      }) => {
        const params = new URLSearchParams();
        if (query?.page) params.set('page', String(query.page));
        if (query?.limit) params.set('limit', String(query.limit));
        if (query?.search) params.set('search', query.search);
        if (query?.difficulty) params.set('difficulty', query.difficulty);
        if (query?.topic) params.set('topic', query.topic);
        if (query?.bookmarked !== undefined) params.set('bookmarked', String(query.bookmarked));
        const qs = params.toString();
        return request<PaginatedResult<ProblemSummary>>(`/api/v1/problems${qs ? `?${qs}` : ''}`);
      },
      getById: (idOrSlug: string) => request<ProblemDetail>(`/api/v1/problems/${idOrSlug}`),
      daily: () => request<DailyChallengeData>('/api/v1/problems/daily'),
      getSampleTestCases: (idOrSlug: string) =>
        request<TestCaseSample[]>(`/api/v1/problems/${idOrSlug}/test-cases/sample`),
      getEditorial: (idOrSlug: string) =>
        request<{ editorial: string }>(`/api/v1/problems/${idOrSlug}/editorial`),
      create: (input: {
        slug: string;
        title: string;
        description: string;
        constraints?: string;
        difficulty: Difficulty;
        isPublished?: boolean;
        organizationId?: string | null;
        editorial?: string;
        sqlSetupSql?: string | null;
        tagSlugs?: string[];
        testCases: Array<{
          input: string;
          expectedOutput: string;
          isHidden: boolean;
          orderIndex: number;
        }>;
      }) =>
        request<ProblemSummary>('/api/v1/problems', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      bookmark: (id: string) =>
        request<{ bookmarked: boolean }>(`/api/v1/problems/${id}/bookmark`, { method: 'POST' }),
      unbookmark: (id: string) =>
        request<{ bookmarked: boolean }>(`/api/v1/problems/${id}/bookmark`, { method: 'DELETE' }),
    },
    submissions: {
      run: (input: { problemId: string; language: Language; sourceCode: string; stdin?: string }) =>
        request<QueuedSubmissionData>('/api/v1/submissions/run', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      submit: (input: { problemId: string; language: Language; sourceCode: string; contestId?: string }) =>
        request<QueuedSubmissionData>('/api/v1/submissions', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      list: (query?: { problemId?: string; page?: number; limit?: number }) => {
        const params = new URLSearchParams();
        if (query?.problemId) params.set('problemId', query.problemId);
        if (query?.page) params.set('page', String(query.page));
        if (query?.limit) params.set('limit', String(query.limit));
        const qs = params.toString();
        return request<PaginatedResult<SubmissionSummary>>(`/api/v1/submissions${qs ? `?${qs}` : ''}`);
      },
      getById: (id: string) => request<SubmissionDetail>(`/api/v1/submissions/${id}`),
      getResults: (id: string) =>
        request<SubmissionTestResult[]>(`/api/v1/submissions/${id}/results`),
      benchmarks: (id: string) =>
        request<SubmissionBenchmarkData>(`/api/v1/submissions/${id}/benchmarks`),
    },
    analytics: {
      dashboard: () => request<DashboardAnalytics>('/api/v1/analytics/dashboard'),
      activity: (days = 30) =>
        request<DailyActivityItem[]>(`/api/v1/analytics/activity?days=${days}`),
      topics: () => request<TopicAnalyticsItem[]>('/api/v1/analytics/topics'),
      achievements: () => request<AchievementItem[]>('/api/v1/analytics/achievements'),
      streakStatus: () => request<StreakStatusData>('/api/v1/analytics/streak-status'),
      activateStreakFreeze: (date?: string) =>
        request<StreakStatusData>('/api/v1/analytics/streak-freeze', {
          method: 'POST',
          body: JSON.stringify(date ? { date } : {}),
        }),
    },
    contests: {
      list: (page = 1, limit = 20) =>
        request<PaginatedResult<ContestSummary>>(`/api/v1/contests?page=${page}&limit=${limit}`),
      getById: (idOrSlug: string) => request<ContestDetail>(`/api/v1/contests/${idOrSlug}`),
      register: (id: string) =>
        request<{ registered: boolean }>(`/api/v1/contests/${id}/register`, { method: 'POST' }),
      leaderboard: (id: string) =>
        request<ContestLeaderboardEntry[]>(`/api/v1/contests/${id}/leaderboard`),
      create: (input: {
        title: string;
        slug: string;
        description?: string;
        startsAt: string;
        endsAt: string;
        penaltyPerWrongMinutes?: number;
        problems: Array<{ problemId: string; orderIndex?: number; points?: number }>;
      }) =>
        request<ContestSummary>('/api/v1/contests', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      finalizeRatings: (id: string) =>
        request<{ finalizedCount: number; updates: RatingHistoryEntry[] }>(
          `/api/v1/contests/${id}/finalize-ratings`,
          { method: 'POST' },
        ),
    },
    organizations: {
      listMine: () => request<OrganizationSummary[]>('/api/v1/organizations'),
      create: (input: { name: string; slug: string }) =>
        request<OrganizationSummary>('/api/v1/organizations', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
    },
    assessments: {
      list: () => request<AssessmentSummary[]>('/api/v1/assessments'),
      getById: (id: string) => request<AssessmentSummary>(`/api/v1/assessments/${id}`),
      invite: (id: string, input: { email: string; expiresInDays?: number }) =>
        request<{ inviteId: string; inviteToken: string; expiresAt: string }>(
          `/api/v1/assessments/${id}/invite`,
          { method: 'POST', body: JSON.stringify(input) },
        ),
      start: (id: string, inviteToken: string) =>
        request<AssessmentAttemptData>(`/api/v1/assessments/${id}/start`, {
          method: 'POST',
          body: JSON.stringify({ inviteToken }),
        }),
      submit: (id: string) =>
        request<AssessmentAttemptData>(`/api/v1/assessments/${id}/submit`, { method: 'POST' }),
      reports: (id: string) => request<AssessmentReportRow[]>(`/api/v1/assessments/${id}/reports`),
    },
    ai: {
      explainCode: (input: { language: Language; sourceCode: string; question?: string }) =>
        request<AiTextResponse>('/api/v1/ai/explain-code', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      explainError: (input: { language: Language; sourceCode: string; errorOutput: string }) =>
        request<AiTextResponse>('/api/v1/ai/explain-error', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      hint: (input: { problemId: string; language: Language; sourceCode?: string; tier?: number }) =>
        request<AiTextResponse>('/api/v1/ai/hint', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      generateTestCases: (input: { problemId: string; count?: number }) =>
        request<GeneratedTestCase[]>('/api/v1/ai/generate-test-cases', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      analyzeComplexity: (input: {
        language: Language;
        sourceCode: string;
        problemId?: string;
      }) =>
        request<ComplexityAnalysisResult>('/api/v1/ai/analyze-complexity', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      recommendations: () => request<AiRecommendationItem[]>('/api/v1/ai/recommendations'),
      learningPlan: () => request<AiLearningPlanResponse>('/api/v1/ai/learning-plan'),
    },
    discussions: {
      list: (problemId: string) =>
        request<DiscussionItem[]>(`/api/v1/problems/${problemId}/discussions`),
      create: (problemId: string, input: { title: string; content: string; language?: Language }) =>
        request<DiscussionItem>(`/api/v1/problems/${problemId}/discussions`, {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      upvote: (discussionId: string) =>
        request<{ upvotes: number; hasUpvoted: boolean }>(
          `/api/v1/discussions/${discussionId}/upvote`,
          { method: 'POST' },
        ),
    },
    duels: {
      list: () => request<DuelRoom[]>('/api/v1/duels'),
      create: (problemId: string) =>
        request<DuelRoom>('/api/v1/duels', {
          method: 'POST',
          body: JSON.stringify({ problemId }),
        }),
      join: (duelId: string) =>
        request<DuelRoom>(`/api/v1/duels/${duelId}/join`, { method: 'POST' }),
    },
    classrooms: {
      listMine: () => request<ClassroomSummary[]>('/api/v1/classrooms'),
      create: (input: {
        name: string;
        description?: string;
        section?: string;
        requiresApproval?: boolean;
      }) =>
        request<ClassroomSummary>('/api/v1/classrooms', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      update: (
        classroomId: string,
        input: {
          name?: string;
          description?: string;
          section?: string;
          isJoinLocked?: boolean;
          requiresApproval?: boolean;
        },
      ) =>
        request<ClassroomSummary>(`/api/v1/classrooms/${classroomId}`, {
          method: 'PATCH',
          body: JSON.stringify(input),
        }),
      regenerateJoinCode: (classroomId: string) =>
        request<ClassroomSummary>(`/api/v1/classrooms/${classroomId}/regenerate-code`, {
          method: 'POST',
        }),
      join: (input: string | { joinCode: string; rollNumber?: string; section?: string }) =>
        request<ClassroomSummary>('/api/v1/classrooms/join', {
          method: 'POST',
          body: JSON.stringify(typeof input === 'string' ? { joinCode: input } : input),
        }),
      getById: (id: string) => request<ClassroomDetail>(`/api/v1/classrooms/${id}`),
      listMembers: (classroomId: string, status?: ClassroomJoinRequestStatus) =>
        request<ClassroomRosterMember[]>(
          `/api/v1/classrooms/${classroomId}/members${status ? `?status=${status}` : ''}`,
        ),
      reviewMember: (
        classroomId: string,
        studentId: string,
        decision: 'APPROVED' | 'REJECTED' | 'REMOVED',
      ) =>
        request<ClassroomRosterMember>(
          `/api/v1/classrooms/${classroomId}/members/${studentId}/review`,
          {
            method: 'POST',
            body: JSON.stringify({ decision }),
          },
        ),
      updateMember: (
        classroomId: string,
        studentId: string,
        input: { rollNumber?: string; section?: string },
      ) =>
        request<ClassroomRosterMember>(`/api/v1/classrooms/${classroomId}/members/${studentId}`, {
          method: 'PATCH',
          body: JSON.stringify(input),
        }),
      removeMember: (classroomId: string, studentId: string) =>
        request<{ removed: boolean }>(`/api/v1/classrooms/${classroomId}/members/${studentId}`, {
          method: 'DELETE',
        }),
      createAssignment: (
        classroomId: string,
        input: { problemId: string; title: string; points?: number; dueAt?: string },
      ) =>
        request<ClassroomAssignmentItem>(`/api/v1/classrooms/${classroomId}/assignments`, {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      gradebook: (classroomId: string) =>
        request<ClassroomGradebookRow[]>(`/api/v1/classrooms/${classroomId}/gradebook`),
      similarity: (classroomId: string, problemId: string) =>
        request<PlagiarismMatch[]>(
          `/api/v1/classrooms/${classroomId}/similarity?problemId=${problemId}`,
        ),
      listAnnouncements: (classroomId: string) =>
        request<ClassroomAnnouncement[]>(`/api/v1/classrooms/${classroomId}/announcements`),
      announce: (
        classroomId: string,
        input: { title: string; body?: string; bodyMarkdown?: string; isPinned?: boolean },
      ) =>
        request<{ announcement: ClassroomAnnouncement; notifiedCount: number }>(
          `/api/v1/classrooms/${classroomId}/announce`,
          {
            method: 'POST',
            body: JSON.stringify(input),
          },
        ),
      pinAnnouncement: (classroomId: string, announcementId: string, isPinned: boolean) =>
        request<ClassroomAnnouncement>(
          `/api/v1/classrooms/${classroomId}/announcements/${announcementId}/pin`,
          {
            method: 'PATCH',
            body: JSON.stringify({ isPinned }),
          },
        ),
      deleteAnnouncement: (classroomId: string, announcementId: string) =>
        request<{ deleted: boolean }>(
          `/api/v1/classrooms/${classroomId}/announcements/${announcementId}`,
          { method: 'DELETE' },
        ),
      listNotes: (classroomId: string) =>
        request<ClassroomNote[]>(`/api/v1/classrooms/${classroomId}/notes`),
      createNote: (
        classroomId: string,
        input: { title: string; contentMarkdown: string; tagIds?: string[] },
      ) =>
        request<ClassroomNote>(`/api/v1/classrooms/${classroomId}/notes`, {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      updateNote: (
        classroomId: string,
        noteId: string,
        input: { title?: string; contentMarkdown?: string; tagIds?: string[] },
      ) =>
        request<ClassroomNote>(`/api/v1/classrooms/${classroomId}/notes/${noteId}`, {
          method: 'PATCH',
          body: JSON.stringify(input),
        }),
      deleteNote: (classroomId: string, noteId: string) =>
        request<{ deleted: boolean }>(`/api/v1/classrooms/${classroomId}/notes/${noteId}`, {
          method: 'DELETE',
        }),
      requestNoteUploadUrl: (classroomId: string, input: NoteUploadUrlRequest) =>
        request<NoteUploadUrlResponse>(`/api/v1/classrooms/${classroomId}/notes/upload-url`, {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      finalizeNoteAttachment: (
        classroomId: string,
        noteId: string,
        input: FinalizeNoteAttachmentRequest,
      ) =>
        request<NoteAttachment>(
          `/api/v1/classrooms/${classroomId}/notes/${noteId}/attachments`,
          {
            method: 'POST',
            body: JSON.stringify(input),
          },
        ),
      getNoteAttachmentDownloadUrl: (classroomId: string, attachmentId: string) =>
        request<NoteAttachmentDownloadResponse>(
          `/api/v1/classrooms/${classroomId}/notes/attachments/${attachmentId}/download`,
        ),
      deleteNoteAttachment: (classroomId: string, attachmentId: string) =>
        request<{ deleted: boolean }>(
          `/api/v1/classrooms/${classroomId}/notes/attachments/${attachmentId}`,
          { method: 'DELETE' },
        ),
    },
    notifications: {
      list: (page = 1, limit = 20) =>
        request<PaginatedResult<NotificationItem>>(
          `/api/v1/notifications?page=${page}&limit=${limit}`,
        ),
      markRead: (id: string) =>
        request<{ read: boolean }>(`/api/v1/notifications/${id}/read`, { method: 'PATCH' }),
    },
    tracks: {
      list: () => request<StudyTrackSummary[]>('/api/v1/tracks'),
      getBySlug: (slug: string) => request<StudyTrackDetail>(`/api/v1/tracks/${slug}`),
    },
    reviews: {
      list: (submissionId: string) =>
        request<SubmissionReviewItem[]>(`/api/v1/submissions/${submissionId}/reviews`),
      create: (submissionId: string, comment: string) =>
        request<SubmissionReviewItem>(`/api/v1/submissions/${submissionId}/reviews`, {
          method: 'POST',
          body: JSON.stringify({ comment }),
        }),
    },
    integrity: {
      logEvent: (assessmentId: string, eventType: 'TAB_SWITCH' | 'LARGE_PASTE' | 'WINDOW_BLUR') =>
        request<{ logged: boolean }>(`/api/v1/assessments/${assessmentId}/events`, {
          method: 'POST',
          body: JSON.stringify({ eventType }),
        }),
    },
    enterprise: {
      auditLogs: (page = 1, limit = 25) =>
        request<PaginatedResult<AuditLogItem>>(`/api/v1/audit-logs?page=${page}&limit=${limit}`),
      metrics: () => request<SystemMetricsData>('/api/v1/metrics'),
      createApiKey: (orgId: string, name: string) =>
        request<{ id: string; name: string; rawKey: string }>(`/api/v1/organizations/${orgId}/api-keys`, {
          method: 'POST',
          body: JSON.stringify({ name }),
        }),
      listWebhooks: (orgId: string) =>
        request<OrgWebhookSummary[]>(`/api/v1/organizations/${orgId}/webhooks`),
      createWebhook: (orgId: string, url: string, events: string[]) =>
        request<{ id: string; url: string; signingSecret: string }>(
          `/api/v1/organizations/${orgId}/webhooks`,
          { method: 'POST', body: JSON.stringify({ url, events }) },
        ),
      updateBranding: (
        orgId: string,
        input: {
          logoUrl?: string | null;
          primaryColor?: string | null;
          ssoDomain?: string | null;
          ssoProvider?: string | null;
        },
      ) =>
        request<{
          id: string;
          name: string;
          slug: string;
          logoUrl: string | null;
          primaryColor: string | null;
          ssoDomain: string | null;
          ssoProvider: string | null;
        }>(`/api/v1/organizations/${orgId}/branding`, {
          method: 'PATCH',
          body: JSON.stringify(input),
        }),
      skillMatrix: (orgId: string) =>
        request<SkillMatrixRow[]>(`/api/v1/organizations/${orgId}/skill-matrix`),
      bulkInvite: (assessmentId: string, emails: string[]) =>
        request<{ invitedCount: number; skippedCount: number }>(
          `/api/v1/assessments/${assessmentId}/invite-bulk`,
          { method: 'POST', body: JSON.stringify({ emails }) },
        ),
      saveSnapshot: (
        assessmentId: string,
        input: { problemId: string; language: Language; sourceCode: string },
      ) =>
        request<{ id: string }>(`/api/v1/assessments/${assessmentId}/snapshots`, {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      listAttempts: (assessmentId: string) =>
        request<
          Array<{
            id: string;
            userId: string;
            candidateName: string;
            candidateEmail: string;
            status: string;
            totalScore: number;
            startedAt: string;
          }>
        >(`/api/v1/assessments/${assessmentId}/attempts`),
      playback: (assessmentId: string, attemptId: string) =>
        request<CodeSnapshotItem[]>(
          `/api/v1/assessments/${assessmentId}/attempts/${attemptId}/playback`,
        ),
      createMcq: (
        assessmentId: string,
        input: { question: string; options: string[]; correctIndex: number; points?: number },
      ) =>
        request<AssessmentMcqPublic>(`/api/v1/assessments/${assessmentId}/mcqs`, {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      listMcqs: (assessmentId: string) =>
        request<AssessmentMcqPublic[]>(`/api/v1/assessments/${assessmentId}/mcqs`),
      answerMcq: (assessmentId: string, input: { mcqId: string; selectedIndex: number }) =>
        request<{ mcqId: string; recorded: boolean; pointsAwarded: number }>(
          `/api/v1/assessments/${assessmentId}/mcqs/answer`,
          { method: 'POST', body: JSON.stringify(input) },
        ),
    },
    interviews: {
      list: () => request<InterviewRoomData[]>('/api/v1/interviews'),
      create: (input: { title: string; problemId?: string | null; language?: Language }) =>
        request<InterviewRoomData>('/api/v1/interviews', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      getByCode: (code: string) => request<InterviewRoomData>(`/api/v1/interviews/${code}`),
      update: (
        code: string,
        input: { language?: Language; sourceCode?: string; notes?: string },
      ) =>
        request<InterviewRoomData>(`/api/v1/interviews/${code}`, {
          method: 'PATCH',
          body: JSON.stringify(input),
        }),
      end: (code: string) =>
        request<InterviewRoomData>(`/api/v1/interviews/${code}/end`, { method: 'POST' }),
    },
  };
}

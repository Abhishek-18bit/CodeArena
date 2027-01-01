export enum RoleName {
  STUDENT = 'STUDENT',
  TEACHER = 'TEACHER',
  DEVELOPER = 'DEVELOPER',
  RECRUITER = 'RECRUITER',
  INSTITUTION_ADMIN = 'INSTITUTION_ADMIN',
  PLATFORM_ADMIN = 'PLATFORM_ADMIN',
}

export enum Difficulty {
  EASY = 'EASY',
  MEDIUM = 'MEDIUM',
  HARD = 'HARD',
}

export enum Language {
  CPP = 'cpp',
  JAVA = 'java',
  PYTHON = 'python',
  JAVASCRIPT = 'javascript',
  GO = 'go',
  RUST = 'rust',
  TYPESCRIPT = 'typescript',
  SQL = 'sql',
}

export enum ExecutionMode {
  RUN = 'RUN',
  SUBMIT = 'SUBMIT',
}

export enum Verdict {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  WRONG_ANSWER = 'WRONG_ANSWER',
  TIME_LIMIT_EXCEEDED = 'TIME_LIMIT_EXCEEDED',
  MEMORY_LIMIT_EXCEEDED = 'MEMORY_LIMIT_EXCEEDED',
  COMPILATION_ERROR = 'COMPILATION_ERROR',
  RUNTIME_ERROR = 'RUNTIME_ERROR',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
}

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

export interface ApiSuccessResponse<T> {
  success: true;
  message: string;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: ErrorCode;
    message: string;
    details?: unknown[];
  };
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResult<T> {
  items: T[];
  pagination: PaginationMeta;
}

export interface SubmissionJobPayload {
  submissionId: string;
  userId: string;
  problemId: string;
  contestId?: string;
  mode: ExecutionMode;
  language: Language;
  sourceCode: string;
  stdin?: string;
}

export interface NotificationJobPayload {
  userId: string;
  channel: 'IN_APP' | 'EMAIL' | 'PUSH';
  type: string;
  title: string;
  body: string;
  metadata?: Record<string, unknown>;
}

export type SocketEventName =
  | 'submission:status'
  | 'submission:completed'
  | 'contest:leaderboard'
  | 'notification:new'
  | 'assessment:started'
  | 'duel:joined'
  | 'duel:completed'
  | 'interview:code_sync'
  | 'interview:notes_sync';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  handle?: string | null;
  handleUpdatedAt?: string | null;
  bio: string | null;
  avatarUrl: string | null;
  githubUrl?: string | null;
  linkedinUrl?: string | null;
  preferredLanguage?: Language | null;
  rating?: number;
  maxRating?: number;
  emailVerified?: boolean;
  emailVerifiedAt: string | null;
  createdAt: string;
  roles: RoleName[];
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResult extends AuthTokens {
  user: UserProfile;
}

export interface RegisterStartRequest {
  email: string;
  password: string;
  name: string;
  role?: RoleName;
}

export interface RegisterStartResponse {
  email: string;
  maskedEmail: string;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
  requiresOtpVerification: true;
  emailVerified: false;
}

export interface VerifyEmailOtpRequest {
  email: string;
  otp: string;
}

export interface ResendEmailOtpRequest {
  email: string;
}

export interface ResendEmailOtpResponse {
  email: string;
  maskedEmail: string;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
  requiresOtpVerification: true;
}

export interface UserStats {
  userId: string;
  totalSolved: number;
  easySolved: number;
  mediumSolved: number;
  hardSolved: number;
  totalSubmissions: number;
  acceptanceRate: number;
  currentStreak: number;
}

export interface TagItem {
  id: string;
  name: string;
  slug: string;
}

export interface TestCaseSample {
  id: string;
  input: string;
  expectedOutput: string;
  orderIndex: number;
}

export interface ProblemSummary {
  id: string;
  slug: string;
  title: string;
  difficulty: Difficulty;
  tags: TagItem[];
  isBookmarked: boolean;
}

export interface ProblemDetail extends ProblemSummary {
  description: string;
  constraints: string;
  timeLimitMs: number;
  memoryLimitKb: number;
  sampleTestCases: TestCaseSample[];
  sqlSetupSql?: string | null;
}

export interface QueuedSubmissionData {
  submissionId: string;
  status: Verdict;
}

export interface SubmissionSummary {
  id: string;
  problemId: string;
  mode: ExecutionMode;
  language: Language;
  verdict: Verdict;
  executionTimeMs: number | null;
  memoryKb: number | null;
  createdAt: string;
}

export interface SubmissionDetail extends SubmissionSummary {
  sourceCode: string;
  stdin: string | null;
  compileOutput: string | null;
}

export interface SubmissionTestResult {
  id: string;
  testCaseId: string | null;
  isHidden: boolean;
  verdict: Verdict;
  executionTimeMs: number | null;
  memoryKb: number | null;
  stdout: string | null;
  stderr: string | null;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export interface RealtimeBridgeMessage {
  room: string;
  event: SocketEventName;
  payload: Record<string, unknown>;
}

export interface DashboardAnalytics {
  totalSolved: number;
  easySolved: number;
  mediumSolved: number;
  hardSolved: number;
  totalSubmissions: number;
  acceptedSubmissions: number;
  acceptanceRate: number;
  currentStreak: number;
  longestStreak: number;
}

export interface DailyActivityItem {
  date: string;
  submissionsCount: number;
  acceptedCount: number;
}

export interface TopicAnalyticsItem {
  tagId: string;
  name: string;
  slug: string;
  solvedCount: number;
  submissionsCount: number;
  acceptanceRate: number;
}

export type ContestStatus = 'UPCOMING' | 'LIVE' | 'ENDED';

export interface ContestSummary {
  id: string;
  title: string;
  slug: string;
  startsAt: string;
  endsAt: string;
  status: ContestStatus;
  participantCount: number;
  isRegistered: boolean;
}

export interface ContestProblemItem {
  problemId: string;
  slug: string;
  title: string;
  difficulty: Difficulty;
  orderIndex: number;
  points: number;
}

export interface ContestDetail extends ContestSummary {
  description: string;
  penaltyPerWrongMinutes: number;
  problems: ContestProblemItem[];
}

export interface ContestLeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  score: number;
  solvedCount: number;
  penaltyMinutes: number;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  role: RoleName;
}

export interface AssessmentSummary {
  id: string;
  organizationId: string;
  title: string;
  durationMinutes: number;
  maxCandidates: number;
  startsAt: string;
  endsAt: string;
}

export interface AssessmentAttemptData {
  id: string;
  assessmentId: string;
  startedAt: string;
  deadlineAt: string;
  submittedAt: string | null;
  status: 'IN_PROGRESS' | 'SUBMITTED' | 'EXPIRED';
  totalScore: number;
}

export interface AssessmentReportRow {
  candidateEmail: string;
  candidateName: string | null;
  status: string;
  totalScore: number;
  startedAt: string | null;
  submittedAt: string | null;
}

export interface AiTextResponse {
  content: string;
  model: string;
}

export interface AiRecommendationItem {
  problemId: string;
  slug: string;
  title: string;
  difficulty: Difficulty;
  reason: string;
}

export interface AiLearningPlanResponse {
  summary: string;
  weakTopics: string[];
  recommendedNextSteps: string[];
}

export interface AchievementItem {
  id: string;
  code: string;
  title: string;
  description: string;
  icon: string;
  unlockedAt: string | null;
}

export interface DiscussionItem {
  id: string;
  problemId: string;
  authorId: string;
  authorName: string;
  title: string;
  content: string;
  language: string | null;
  upvotes: number;
  hasUpvoted: boolean;
  createdAt: string;
}

export interface DuelRoom {
  id: string;
  problemId: string;
  problemTitle: string;
  creatorId: string;
  opponentId: string | null;
  winnerId: string | null;
  status: 'WAITING' | 'LIVE' | 'COMPLETED';
  createdAt: string;
}

export enum ClassroomJoinRequestStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  REMOVED = 'REMOVED',
}

export interface ClassroomSummary {
  id: string;
  name: string;
  description: string;
  section: string;
  joinCode: string;
  isJoinLocked: boolean;
  requiresApproval: boolean;
  teacherId: string;
  teacherName: string;
  studentCount: number;
  assignmentCount: number;
  pendingCount?: number;
  myMembershipStatus?: ClassroomJoinRequestStatus | 'OWNER';
}

export interface ClassroomRosterMember {
  studentId: string;
  studentName: string;
  studentEmail: string;
  status: ClassroomJoinRequestStatus;
  rollNumber: string;
  section: string;
  requestedAt: string;
  reviewedAt: string | null;
  reviewedById: string | null;
  joinedAt: string;
}

export interface ClassroomAnnouncement {
  id: string;
  classroomId: string;
  authorId: string;
  authorName: string;
  title: string;
  bodyMarkdown: string;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NoteAttachment {
  id: string;
  noteId: string;
  classroomId: string;
  uploaderId: string;
  fileName: string;
  objectKey: string;
  mimeType: string;
  sizeBytes: number;
  sha256Hash: string | null;
  version: number;
  createdAt: string;
}

export interface NoteUploadUrlRequest {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256Hash?: string;
}

export interface NoteUploadUrlResponse {
  uploadUrl: string;
  objectKey: string;
  expiresInSeconds: number;
  requiredHeaders: Record<string, string>;
}

export interface FinalizeNoteAttachmentRequest {
  objectKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256Hash?: string;
}

export interface NoteAttachmentDownloadResponse {
  downloadUrl: string;
  fileName: string;
  mimeType: string;
  expiresInSeconds: number;
}

export interface ClassroomNote {
  id: string;
  classroomId: string;
  authorId: string;
  authorName: string;
  title: string;
  contentMarkdown: string;
  tagIds: string[];
  attachments?: NoteAttachment[];
  createdAt: string;
  updatedAt: string;
}

export interface ClassroomAssignmentItem {
  id: string;
  problemId: string;
  problemTitle: string;
  difficulty: Difficulty;
  title: string;
  points: number;
  dueAt: string | null;
}

export interface ClassroomDetail extends ClassroomSummary {
  assignments: ClassroomAssignmentItem[];
  roster?: ClassroomRosterMember[];
  pendingRequests?: ClassroomRosterMember[];
  announcements?: ClassroomAnnouncement[];
  notes?: ClassroomNote[];
}

export interface ClassroomGradebookRow {
  studentId: string;
  studentName: string;
  studentEmail: string;
  rollNumber: string;
  section: string;
  solvedAssignments: number;
  totalAssignments: number;
  totalPoints: number;
}

export interface StudyTrackSummary {
  id: string;
  slug: string;
  title: string;
  description: string;
  totalProblems: number;
  solvedProblems: number;
}

export interface StudyTrackDetail extends StudyTrackSummary {
  problems: ProblemSummary[];
}

export interface SubmissionReviewItem {
  id: string;
  submissionId: string;
  teacherId: string;
  teacherName: string;
  comment: string;
  createdAt: string;
}

export interface PlagiarismMatch {
  studentAId: string;
  studentAName: string;
  studentBId: string;
  studentBName: string;
  similarityPercent: number;
  sourceCodeA?: string;
  sourceCodeB?: string;
  languageA?: string;
  languageB?: string;
}

export interface DailyChallengeData {
  date: string;
  bonusXp: number;
  solvedToday: boolean;
  problem: ProblemSummary;
}

export interface StreakStatusData {
  xp: number;
  streakFreezes: number;
  currentStreak: number;
  longestStreak: number;
  frozenDates: string[];
  canFreezeYesterday: boolean;
}

export interface ComplexityAnalysisResult {
  timeComplexity: string;
  spaceComplexity: string;
  explanation: string;
  suggestions: string[];
  model: string;
}

export interface GeneratedTestCase {
  label: string;
  stdin: string;
  reason: string;
}

export interface SubmissionBenchmarkBucket {
  rangeLabel: string;
  count: number;
  isUserBucket: boolean;
}

export interface SubmissionBenchmarkData {
  submissionId: string;
  language: Language;
  executionTimeMs: number;
  memoryKb: number;
  runtimePercentile: number;
  memoryPercentile: number;
  fastestMs: number;
  medianMs: number;
  sampleCount: number;
  histogram: SubmissionBenchmarkBucket[];
}

export interface AuditLogItem {
  id: string;
  userId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: unknown;
  createdAt: string;
}

export interface CodeSnapshotItem {
  id: string;
  problemId: string;
  language: string;
  sourceCode: string;
  capturedAt: string;
}

export interface AssessmentMcqPublic {
  id: string;
  question: string;
  options: string[];
  points: number;
}

export interface SystemMetricsData {
  uptimeSeconds: number;
  memoryRssMb: number;
  heapUsedMb: number;
  queues: {
    submission: Record<string, number>;
    notification: Record<string, number>;
  };
}

export interface RatingHistoryEntry {
  contestId: string;
  contestTitle: string;
  ratingBefore: number;
  ratingAfter: number;
  ratingDelta: number;
  endedAt: string;
}

export interface PublicEducatorClassroom {
  id: string;
  name: string;
  section: string;
  description: string;
  studentCount: number;
  assignmentCount: number;
  requiresApproval: boolean;
}

export interface PublicEducatorDomain {
  name: string;
  slug: string;
  count: number;
  percent: number;
}

export interface PublicEducatorMilestone {
  code: string;
  title: string;
  description: string;
  unlocked: boolean;
}

export interface PublicEducatorSummary {
  studentsTaught: number;
  activeClassroomsCount: number;
  assignmentsCount: number;
  notesCount: number;
  announcementsCount: number;
  reviewsCompleted: number;
  interviewsHosted: number;
  classrooms: PublicEducatorClassroom[];
  assignedDifficulty: {
    total: number;
    easy: number;
    medium: number;
    hard: number;
  };
  teachingDomains: PublicEducatorDomain[];
  studentAcceptanceRate: number;
  educatorMilestones: PublicEducatorMilestone[];
  educatorActivity: DailyActivityItem[];
}

export type HandleUnavailableReason =
  | 'INVALID_FORMAT'
  | 'RESERVED'
  | 'TAKEN'
  | 'SAME_AS_CURRENT';

export interface HandleAvailabilityResponse {
  handle: string;
  available: boolean;
  reason?: HandleUnavailableReason;
}

export interface PublicPortfolioData {
  id: string;
  handle?: string | null;
  name: string;
  bio: string | null;
  avatarUrl: string | null;
  githubUrl?: string | null;
  linkedinUrl?: string | null;
  preferredLanguage?: Language | null;
  roles: RoleName[];
  createdAt: string;
  rating: number;
  maxRating: number;
  rankTitle: string;
  stats: UserStats;
  ratingHistory: RatingHistoryEntry[];
  activity: DailyActivityItem[];
  achievements: AchievementItem[];
  educator?: PublicEducatorSummary;
}

export interface SkillMatrixRow {
  userId: string;
  name: string;
  email: string;
  role: string;
  solvedCount: number;
  topics: Record<string, number>;
}

export interface OrgWebhookSummary {
  id: string;
  url: string;
  events: string[];
  isActive: boolean;
  createdAt: string;
}

export interface InterviewRoomData {
  id: string;
  code: string;
  title: string;
  hostId: string;
  hostName: string;
  problemId: string | null;
  language: Language;
  sourceCode: string;
  notes?: string;
  isHost: boolean;
  status: string;
  createdAt: string;
  endedAt: string | null;
}

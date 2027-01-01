import { z } from 'zod';
import { Difficulty, ExecutionMode, Language, RoleName } from '@codearena/shared-types';

export const languageSchema = z.nativeEnum(Language);
export const difficultySchema = z.nativeEnum(Difficulty);
export const executionModeSchema = z.nativeEnum(ExecutionMode);
export const roleNameSchema = z.nativeEnum(RoleName);

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const problemListQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  difficulty: difficultySchema.optional(),
  topic: z.string().trim().max(100).optional(),
  bookmarked: z.coerce.boolean().optional(),
});

export const testCaseInputSchema = z.object({
  input: z.string(),
  expectedOutput: z.string(),
  isHidden: z.boolean().default(true),
  orderIndex: z.number().int().min(0).default(0),
});

export const createProblemSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain lowercase letters, numbers, and hyphens only'),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().min(10),
  constraints: z.string().default(''),
  difficulty: difficultySchema,
  timeLimitMs: z.number().int().min(100).max(30000).default(2000),
  memoryLimitKb: z.number().int().min(16384).max(1048576).default(262144),
  isPublished: z.boolean().default(false),
  organizationId: z.string().uuid().optional().nullable(),
  referenceSolution: z.string().optional(),
  editorial: z.string().optional(),
  sqlSetupSql: z.string().max(20_000).optional().nullable(),
  tagSlugs: z.array(z.string().trim().min(1)).default([]),
  testCases: z.array(testCaseInputSchema).min(1),
});

export const updateProblemSchema = z
  .object({
    title: z.string().trim().min(2).max(200).optional(),
    description: z.string().trim().min(10).optional(),
    constraints: z.string().optional(),
    difficulty: difficultySchema.optional(),
    timeLimitMs: z.number().int().min(100).max(30000).optional(),
    memoryLimitKb: z.number().int().min(16384).max(1048576).optional(),
    isPublished: z.boolean().optional(),
    referenceSolution: z.string().nullable().optional(),
    sqlSetupSql: z.string().max(20_000).nullable().optional(),
    tagSlugs: z.array(z.string().trim().min(1)).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

export const runCodeSchema = z.object({
  problemId: z.string().uuid(),
  language: languageSchema,
  sourceCode: z.string().min(1).max(100_000),
  stdin: z.string().max(50_000).optional(),
});

export const submitCodeSchema = z.object({
  problemId: z.string().uuid(),
  language: languageSchema,
  sourceCode: z.string().min(1).max(100_000),
  contestId: z.string().uuid().optional(),
});

export const createContestSchema = z.object({
  title: z.string().trim().min(3).max(200),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/),
  description: z.string().default(''),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  penaltyPerWrongMinutes: z.number().int().min(0).max(120).default(10),
  problems: z
    .array(
      z.object({
        problemId: z.string().uuid(),
        orderIndex: z.number().int().min(0).default(0),
        points: z.number().int().min(1).default(100),
      }),
    )
    .min(1),
});

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(150),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .regex(/^[a-z0-9-]+$/),
});

export const createAssessmentSchema = z.object({
  organizationId: z.string().uuid(),
  title: z.string().trim().min(3).max(200),
  description: z.string().default(''),
  durationMinutes: z.number().int().min(5).max(480),
  maxCandidates: z.number().int().min(1).max(10000).default(100),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  problems: z
    .array(
      z.object({
        problemId: z.string().uuid(),
        orderIndex: z.number().int().min(0).default(0),
        points: z.number().int().min(1).default(100),
      }),
    )
    .min(1),
});

export const inviteCandidateSchema = z.object({
  email: z.string().trim().email().max(255).toLowerCase(),
  expiresInDays: z.number().int().min(1).max(30).default(7),
});

export const startAssessmentSchema = z.object({
  inviteToken: z.string().min(1),
});

export const explainCodeSchema = z.object({
  language: languageSchema,
  sourceCode: z.string().min(1).max(20_000),
  question: z.string().trim().max(500).optional(),
});

export const explainErrorSchema = z.object({
  language: languageSchema,
  sourceCode: z.string().min(1).max(20_000),
  errorOutput: z.string().min(1).max(10_000),
});

export const hintRequestSchema = z.object({
  problemId: z.string().uuid(),
  language: languageSchema,
  sourceCode: z.string().max(20_000).optional(),
  tier: z.number().int().min(1).max(3).default(1),
});

export const generateTestCasesSchema = z.object({
  problemId: z.string().uuid(),
  count: z.number().int().min(1).max(6).default(4),
});

export const analyzeComplexitySchema = z.object({
  language: languageSchema,
  sourceCode: z.string().min(1).max(20_000),
  problemId: z.string().uuid().optional(),
});

export const streakFreezeSchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export const createDiscussionSchema = z.object({
  title: z.string().trim().min(3).max(150),
  content: z.string().trim().min(10).max(10_000),
  language: languageSchema.optional(),
});

export const createDuelSchema = z.object({
  problemId: z.string().uuid(),
});

export const createClassroomSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).default(''),
  section: z.string().trim().max(40).default(''),
  requiresApproval: z.boolean().default(false),
});

export const updateClassroomSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(500).optional(),
    section: z.string().trim().max(40).optional(),
    isJoinLocked: z.boolean().optional(),
    requiresApproval: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

export const joinClassroomSchema = z.object({
  joinCode: z.string().trim().min(4).max(16).toUpperCase(),
  rollNumber: z.string().trim().max(40).default(''),
  section: z.string().trim().max(40).default(''),
});

export const updateClassroomMemberSchema = z
  .object({
    rollNumber: z.string().trim().max(40).optional(),
    section: z.string().trim().max(40).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

export const reviewClassroomMemberSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED', 'REMOVED']),
});

export const ALLOWED_NOTE_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'text/markdown',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/zip',
] as const;

export const MAX_NOTE_ATTACHMENT_BYTES = 25 * 1024 * 1024;

export const noteMimeTypeSchema = z.enum(ALLOWED_NOTE_MIME_TYPES, {
  errorMap: () => ({
    message:
      'Unsupported file type. Allowed: PDF, PNG, JPEG, WebP, TXT, Markdown, DOCX, PPTX, or ZIP.',
  }),
});

export const requestNoteUploadUrlSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: noteMimeTypeSchema,
  sizeBytes: z
    .number()
    .int()
    .min(1, 'File cannot be empty')
    .max(MAX_NOTE_ATTACHMENT_BYTES, 'File exceeds 25 MB limit'),
  sha256Hash: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-f0-9]{64}$/, 'Invalid SHA-256 hash')
    .optional(),
});

export const finalizeNoteAttachmentSchema = z.object({
  objectKey: z.string().trim().min(1).max(500),
  fileName: z.string().trim().min(1).max(200),
  mimeType: noteMimeTypeSchema,
  sizeBytes: z
    .number()
    .int()
    .min(1, 'File cannot be empty')
    .max(MAX_NOTE_ATTACHMENT_BYTES, 'File exceeds 25 MB limit'),
  sha256Hash: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-f0-9]{64}$/, 'Invalid SHA-256 hash')
    .optional(),
});

export const createClassroomNoteSchema = z.object({
  title: z.string().trim().min(2).max(160),
  contentMarkdown: z.string().trim().min(1).max(20_000),
  tagIds: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
});

export const updateClassroomNoteSchema = z
  .object({
    title: z.string().trim().min(2).max(160).optional(),
    contentMarkdown: z.string().trim().min(1).max(20_000).optional(),
    tagIds: z.array(z.string().trim().min(1).max(60)).max(12).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

export const pinClassroomAnnouncementSchema = z.object({
  isPinned: z.boolean(),
});

export const createAssignmentSchema = z.object({
  problemId: z.string().uuid(),
  title: z.string().trim().min(2).max(160),
  points: z.number().int().min(1).max(1000).default(100),
  dueAt: z.string().datetime().optional(),
});

export const googleAuthSchema = z.object({
  idToken: z.string().min(10),
  role: z.enum([RoleName.STUDENT, RoleName.TEACHER]).optional().default(RoleName.STUDENT),
});

export const integrityEventSchema = z.object({
  eventType: z.enum(['TAB_SWITCH', 'LARGE_PASTE', 'WINDOW_BLUR']),
  metadata: z.record(z.unknown()).optional(),
});

export const submissionReviewSchema = z.object({
  comment: z.string().trim().min(2).max(2000),
});

export const classroomAnnouncementSchema = z.object({
  title: z.string().trim().min(2).max(150),
  body: z.string().trim().min(2).max(5000).optional(),
  bodyMarkdown: z.string().trim().min(2).max(5000).optional(),
  isPinned: z.boolean().optional().default(false),
}).refine((d) => Boolean((d.bodyMarkdown ?? d.body ?? '').trim()), {
  message: 'Announcement message is required',
});

export const ssoLoginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  organizationSlug: z.string().trim().min(2).max(100),
  ssoToken: z.string().min(8),
});

export const bulkInviteSchema = z.object({
  emails: z.array(z.string().trim().email().toLowerCase()).min(1).max(500),
  expiresInDays: z.number().int().min(1).max(30).default(7),
});

export const orgBrandingSchema = z.object({
  logoUrl: z.string().url().nullable().optional(),
  primaryColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullable()
    .optional(),
  ssoDomain: z.string().trim().min(3).max(120).nullable().optional(),
  ssoProvider: z.string().trim().min(2).max(50).nullable().optional(),
});

export const createOrgApiKeySchema = z.object({
  name: z.string().trim().min(2).max(100),
});

export const createOrgWebhookSchema = z.object({
  url: z.string().url().max(500),
  events: z.array(z.enum(['assessment.completed', 'candidate.scored'])).min(1),
});

export const createMcqSchema = z.object({
  question: z.string().trim().min(5).max(2000),
  options: z.array(z.string().trim().min(1).max(500)).min(2).max(6),
  correctIndex: z.number().int().min(0).max(5),
  points: z.number().int().min(1).max(500).default(10),
});

export const codeSnapshotSchema = z.object({
  problemId: z.string().uuid(),
  language: languageSchema,
  sourceCode: z.string().max(100_000),
});

export const createInterviewRoomSchema = z.object({
  title: z.string().trim().min(2).max(160),
  problemId: z.string().uuid().optional().nullable(),
  language: languageSchema.optional().default(Language.CPP),
});

export const updateInterviewRoomSchema = z.object({
  language: languageSchema.optional(),
  sourceCode: z.string().max(100_000).optional(),
  notes: z.string().max(20_000).optional(),
});

export const submissionListQuerySchema = paginationQuerySchema.extend({
  problemId: z.string().uuid().optional(),
});

export const GMAIL_EMAIL_REGEX = /^[a-z0-9._%+-]+@gmail\.com$/;
export const EMAIL_OTP_REGEX = /^\d{6}$/;

export function canonicalizeEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  const atIndex = normalized.lastIndexOf('@');
  if (atIndex === -1) return normalized;

  const localPart = normalized.slice(0, atIndex);
  const domain = normalized.slice(atIndex + 1);
  if (domain !== 'gmail.com') {
    return normalized;
  }

  const plusIndex = localPart.indexOf('+');
  const baseLocal = (plusIndex === -1 ? localPart : localPart.slice(0, plusIndex)).replace(
    /\./g,
    '',
  );
  if (!baseLocal) {
    return normalized;
  }

  return `${baseLocal}@gmail.com`;
}

export function maskEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  const atIndex = normalized.indexOf('@');
  if (atIndex <= 0) return '***@gmail.com';

  const local = normalized.slice(0, atIndex);
  const domain = normalized.slice(atIndex + 1);
  if (local.length <= 2) {
    return `${local[0]}***@${domain}`;
  }
  return `${local.slice(0, 2)}***${local.slice(-1)}@${domain}`;
}

export const gmailEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(255)
  .email('Please enter a valid email address')
  .regex(GMAIL_EMAIL_REGEX, 'Only @gmail.com addresses are allowed');

export const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
  .regex(/[0-9]/, 'Password must include at least one number');

export const registerSchema = z.object({
  email: gmailEmailSchema,
  password: strongPasswordSchema,
  name: z.string().trim().min(2).max(100),
  role: z
    .enum([RoleName.STUDENT, RoleName.TEACHER, RoleName.DEVELOPER])
    .optional()
    .default(RoleName.STUDENT),
});

export const registerStartSchema = registerSchema;

export const verifyEmailOtpSchema = z.object({
  email: gmailEmailSchema,
  otp: z.string().trim().regex(EMAIL_OTP_REGEX, 'Enter the 6-digit numeric verification code'),
});

export const resendEmailOtpSchema = z.object({
  email: gmailEmailSchema,
});

export const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1).max(128),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1),
});

export const logoutSchema = z.object({
  refreshToken: z.string().min(1).optional(),
  allSessions: z.boolean().optional().default(false),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

const optionalHttpUrlSchema = z
  .union([
    z.literal(''),
    z
      .string()
      .trim()
      .max(500)
      .url('Please enter a valid URL (https://...)')
      .refine((url) => /^https?:\/\//i.test(url), {
        message: 'URL must start with https:// or http://',
      }),
  ])
  .nullable()
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val.trim() === '') return null;
    return val.trim();
  });

export const HANDLE_REGEX = /^[a-z0-9](?:[a-z0-9_-]{1,18}[a-z0-9])$/;
export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const RESERVED_HANDLES = new Set<string>([
  'admin',
  'api',
  'auth',
  'login',
  'signup',
  'register',
  'dashboard',
  'problems',
  'contests',
  'classrooms',
  'duels',
  'assessments',
  'interviews',
  'settings',
  'profile',
  'tracks',
  'teacher',
  'recruiter',
  'notifications',
  'codearena',
  'support',
  'official',
  'help',
  'docs',
  'status',
  'health',
  'u',
]);

export const handleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(HANDLE_REGEX, 'Use 3–20 lowercase letters, numbers, _ or - (start/end alphanumeric)')
  .refine((val) => !UUID_REGEX.test(val), {
    message: 'Handle cannot match a UUID format',
  })
  .refine((val) => !RESERVED_HANDLES.has(val), {
    message: 'This handle is reserved',
  });

export const updateHandleSchema = z.object({
  handle: handleSchema,
});

export const handleQuerySchema = z.object({
  handle: z.string().trim().min(1).max(40).toLowerCase(),
});

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    bio: z.string().trim().max(500).nullable().optional(),
    avatarUrl: optionalHttpUrlSchema,
    githubUrl: optionalHttpUrlSchema,
    linkedinUrl: optionalHttpUrlSchema,
    preferredLanguage: languageSchema.nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

export const nativeToWebViewMessageSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('INIT_EDITOR'),
    payload: z.object({
      language: languageSchema,
      sourceCode: z.string(),
      theme: z.enum(['dark', 'light']),
      fontSize: z.number().int().min(10).max(28).default(14),
    }),
  }),
  z.object({
    type: z.literal('SET_LANGUAGE'),
    payload: z.object({ language: languageSchema }),
  }),
  z.object({
    type: z.literal('SET_CODE'),
    payload: z.object({ sourceCode: z.string() }),
  }),
  z.object({
    type: z.literal('SET_THEME'),
    payload: z.object({ theme: z.enum(['dark', 'light']) }),
  }),
  z.object({
    type: z.literal('SET_FONT_SIZE'),
    payload: z.object({ fontSize: z.number().int().min(10).max(28) }),
  }),
]);

export const webViewToNativeMessageSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('EDITOR_READY'),
    payload: z.object({}),
  }),
  z.object({
    type: z.literal('CODE_CHANGED'),
    payload: z.object({ sourceCode: z.string() }),
  }),
  z.object({
    type: z.literal('RUN_CODE'),
    payload: z.object({
      language: languageSchema,
      sourceCode: z.string().min(1),
      stdin: z.string().optional(),
    }),
  }),
  z.object({
    type: z.literal('SUBMIT_CODE'),
    payload: z.object({
      language: languageSchema,
      sourceCode: z.string().min(1),
    }),
  }),
]);

export type RegisterInput = z.infer<typeof registerSchema>;
export type RegisterFormValues = z.input<typeof registerSchema>;
export type RegisterStartInput = z.infer<typeof registerStartSchema>;
export type VerifyEmailOtpInput = z.infer<typeof verifyEmailOtpSchema>;
export type ResendEmailOtpInput = z.infer<typeof resendEmailOtpSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
export type LogoutInput = z.infer<typeof logoutSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type UpdateProfileFormValues = z.input<typeof updateProfileSchema>;
export type UpdateHandleInput = z.infer<typeof updateHandleSchema>;
export type HandleQuery = z.infer<typeof handleQuerySchema>;
export type ProblemListQuery = z.infer<typeof problemListQuerySchema>;
export type CreateProblemInput = z.infer<typeof createProblemSchema>;
export type UpdateProblemInput = z.infer<typeof updateProblemSchema>;
export type RunCodeInput = z.infer<typeof runCodeSchema>;
export type SubmitCodeInput = z.infer<typeof submitCodeSchema>;
export type SubmissionListQuery = z.infer<typeof submissionListQuerySchema>;
export type CreateContestInput = z.infer<typeof createContestSchema>;
export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type CreateAssessmentInput = z.infer<typeof createAssessmentSchema>;
export type InviteCandidateInput = z.infer<typeof inviteCandidateSchema>;
export type StartAssessmentInput = z.infer<typeof startAssessmentSchema>;
export type ExplainCodeInput = z.infer<typeof explainCodeSchema>;
export type ExplainErrorInput = z.infer<typeof explainErrorSchema>;
export type HintRequestInput = z.infer<typeof hintRequestSchema>;
export type GenerateTestCasesInput = z.infer<typeof generateTestCasesSchema>;
export type AnalyzeComplexityInput = z.infer<typeof analyzeComplexitySchema>;
export type StreakFreezeInput = z.infer<typeof streakFreezeSchema>;
export type CreateDiscussionInput = z.infer<typeof createDiscussionSchema>;
export type CreateDuelInput = z.infer<typeof createDuelSchema>;
export type CreateClassroomInput = z.infer<typeof createClassroomSchema>;
export type UpdateClassroomInput = z.infer<typeof updateClassroomSchema>;
export type JoinClassroomInput = z.infer<typeof joinClassroomSchema>;
export type UpdateClassroomMemberInput = z.infer<typeof updateClassroomMemberSchema>;
export type ReviewClassroomMemberInput = z.infer<typeof reviewClassroomMemberSchema>;
export type CreateClassroomNoteInput = z.infer<typeof createClassroomNoteSchema>;
export type UpdateClassroomNoteInput = z.infer<typeof updateClassroomNoteSchema>;
export type RequestNoteUploadUrlInput = z.infer<typeof requestNoteUploadUrlSchema>;
export type FinalizeNoteAttachmentInput = z.infer<typeof finalizeNoteAttachmentSchema>;
export type PinClassroomAnnouncementInput = z.infer<typeof pinClassroomAnnouncementSchema>;
export type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>;
export type GoogleAuthInput = z.infer<typeof googleAuthSchema>;
export type IntegrityEventInput = z.infer<typeof integrityEventSchema>;
export type SubmissionReviewInput = z.infer<typeof submissionReviewSchema>;
export type ClassroomAnnouncementInput = z.infer<typeof classroomAnnouncementSchema>;
export type SsoLoginInput = z.infer<typeof ssoLoginSchema>;
export type BulkInviteInput = z.infer<typeof bulkInviteSchema>;
export type OrgBrandingInput = z.infer<typeof orgBrandingSchema>;
export type CreateOrgApiKeyInput = z.infer<typeof createOrgApiKeySchema>;
export type CreateOrgWebhookInput = z.infer<typeof createOrgWebhookSchema>;
export type CreateMcqInput = z.infer<typeof createMcqSchema>;
export type CodeSnapshotInput = z.infer<typeof codeSnapshotSchema>;
export type CreateInterviewRoomInput = z.infer<typeof createInterviewRoomSchema>;
export type UpdateInterviewRoomInput = z.infer<typeof updateInterviewRoomSchema>;
export type NativeToWebViewMessage = z.infer<typeof nativeToWebViewMessageSchema>;
export type WebViewToNativeMessage = z.infer<typeof webViewToNativeMessageSchema>;

import type { AssessmentReportRow } from '@codearena/shared-types';
import { AttemptStatus, InviteStatus } from '@prisma/client';
import { notificationQueue } from '../../queues/notification.queue.js';
import { generateOpaqueToken, hashToken } from '../../shared/crypto.js';
import { AppError } from '../../shared/errors.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { assessmentsRepository } from './assessments.repository.js';
import type {
  AnswerMcqInput,
  BulkInviteInput,
  CodeSnapshotInput,
  CreateAssessmentInput,
  CreateMcqInput,
  IntegrityEventInput,
  InviteCandidateInput,
  StartAssessmentInput,
} from './assessments.schema.js';

function formatAssessment(a: {
  id: string;
  organizationId: string;
  title: string;
  durationMinutes: number;
  maxCandidates: number;
  startsAt: Date;
  endsAt: Date;
}) {
  return {
    id: a.id,
    organizationId: a.organizationId,
    title: a.title,
    durationMinutes: a.durationMinutes,
    maxCandidates: a.maxCandidates,
    startsAt: a.startsAt.toISOString(),
    endsAt: a.endsAt.toISOString(),
  };
}

export const assessmentsService = {
  async list(userId: string) {
    const items = await assessmentsRepository.listForUserOrganizations(userId);
    return items.map(formatAssessment);
  },

  async create(userId: string, input: CreateAssessmentInput) {
    const membership = await assessmentsRepository.findOrgMembership(input.organizationId, userId);
    if (!membership) {
      throw new AppError(403, 'FORBIDDEN', 'You do not belong to this organization');
    }

    if (new Date(input.endsAt) <= new Date(input.startsAt)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'endsAt must be after startsAt');
    }

    const created = await assessmentsRepository.createAssessment(input);
    return formatAssessment(created);
  },

  async getById(userId: string, assessmentId: string) {
    const assessment = await assessmentsRepository.findById(assessmentId);
    if (!assessment) {
      throw new AppError(404, 'NOT_FOUND', 'Assessment not found');
    }

    const [membership, attempt] = await Promise.all([
      assessmentsRepository.findOrgMembership(assessment.organizationId, userId),
      assessmentsRepository.findAttempt(assessment.id, userId),
    ]);

    if (!membership && !attempt) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have access to this assessment');
    }

    return {
      ...formatAssessment(assessment),
      description: assessment.description,
      problems: assessment.problems.map((ap) => ({
        problemId: ap.problem.id,
        slug: ap.problem.slug,
        title: ap.problem.title,
        difficulty: ap.problem.difficulty,
        orderIndex: ap.orderIndex,
        points: ap.points,
      })),
    };
  },

  async invite(userId: string, assessmentId: string, input: InviteCandidateInput) {
    const assessment = await assessmentsRepository.findById(assessmentId);
    if (!assessment) {
      throw new AppError(404, 'NOT_FOUND', 'Assessment not found');
    }

    const membership = await assessmentsRepository.findOrgMembership(assessment.organizationId, userId);
    if (!membership) {
      throw new AppError(403, 'FORBIDDEN', 'Cross-organization access denied');
    }

    const inviteCount = await assessmentsRepository.countInvites(assessment.id);
    if (inviteCount >= assessment.maxCandidates) {
      throw new AppError(409, 'CONFLICT', 'Assessment candidate limit reached');
    }

    const existing = await assessmentsRepository.findInviteByEmail(assessment.id, input.email);
    if (existing && existing.status !== InviteStatus.REVOKED) {
      throw new AppError(409, 'CONFLICT', 'Candidate already has an active invite');
    }

    const rawToken = generateOpaqueToken();
    const expiresAt = new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000);

    const invite = await assessmentsRepository.createInvite({
      assessmentId: assessment.id,
      email: input.email,
      tokenHash: hashToken(rawToken),
      expiresAt,
    });

    await notificationQueue.add('assessment-invite', {
      userId,
      channel: 'EMAIL',
      type: 'ASSESSMENT_INVITE',
      title: `Assessment Invitation: ${assessment.title}`,
      body: `You have been invited to ${assessment.title}.`,
      metadata: { assessmentId: assessment.id, candidateEmail: input.email },
    });

    return {
      inviteId: invite.id,
      inviteToken: rawToken,
      expiresAt: invite.expiresAt.toISOString(),
    };
  },

  async start(userId: string, userEmail: string, assessmentId: string, input: StartAssessmentInput) {
    const invite = await assessmentsRepository.findInviteByTokenHash(hashToken(input.inviteToken));
    if (!invite || invite.assessmentId !== assessmentId) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid assessment invite token');
    }

    if (invite.email.toLowerCase() !== userEmail.toLowerCase()) {
      throw new AppError(403, 'FORBIDDEN', 'This invite was issued for a different email');
    }

    if (invite.status !== InviteStatus.PENDING || invite.expiresAt <= new Date()) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invite is no longer valid');
    }

    const now = new Date();
    if (now < invite.assessment.startsAt || now > invite.assessment.endsAt) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Assessment is not currently open');
    }

    const existingAttempt = await assessmentsRepository.findAttempt(assessmentId, userId);
    if (existingAttempt) {
      throw new AppError(409, 'CONFLICT', 'Assessment attempt already started');
    }

    const deadlineAt = new Date(
      Math.min(
        now.getTime() + invite.assessment.durationMinutes * 60_000,
        invite.assessment.endsAt.getTime(),
      ),
    );

    const attempt = await assessmentsRepository.startAttempt({
      assessmentId,
      userId,
      inviteId: invite.id,
      startedAt: now,
      deadlineAt,
    });

    return {
      id: attempt.id,
      assessmentId: attempt.assessmentId,
      startedAt: attempt.startedAt.toISOString(),
      deadlineAt: attempt.deadlineAt.toISOString(),
      submittedAt: null,
      status: attempt.status,
      totalScore: attempt.totalScore,
    };
  },

  async submit(userId: string, assessmentId: string) {
    const [assessment, attempt] = await Promise.all([
      assessmentsRepository.findById(assessmentId),
      assessmentsRepository.findAttempt(assessmentId, userId),
    ]);

    if (!assessment || !attempt) {
      throw new AppError(404, 'NOT_FOUND', 'Assessment attempt not found');
    }

    if (attempt.status !== AttemptStatus.IN_PROGRESS) {
      throw new AppError(409, 'CONFLICT', 'Assessment attempt has already been finalized');
    }

    const pointsByProblem = new Map<string, number>();
    const problemIds = assessment.problems.map((ap) => {
      pointsByProblem.set(ap.problemId, ap.points);
      return ap.problemId;
    });

    const totalScore = await assessmentsRepository.calculateAttemptScore(
      userId,
      problemIds,
      pointsByProblem,
      attempt.startedAt,
      attempt.deadlineAt,
    );

    const now = new Date();
    if (now > attempt.deadlineAt) {
      await assessmentsRepository.completeAttempt(attempt.id, AttemptStatus.EXPIRED, totalScore);
      throw new AppError(400, 'VALIDATION_ERROR', 'Assessment deadline has passed');
    }

    const completed = await assessmentsRepository.completeAttempt(
      attempt.id,
      AttemptStatus.SUBMITTED,
      totalScore,
      now,
    );

    return {
      id: completed.id,
      assessmentId: completed.assessmentId,
      startedAt: completed.startedAt.toISOString(),
      deadlineAt: completed.deadlineAt.toISOString(),
      submittedAt: completed.submittedAt ? completed.submittedAt.toISOString() : null,
      status: completed.status,
      totalScore: completed.totalScore,
    };
  },

  async reports(userId: string, assessmentId: string): Promise<AssessmentReportRow[]> {
    const assessment = await assessmentsRepository.findById(assessmentId);
    if (!assessment) {
      throw new AppError(404, 'NOT_FOUND', 'Assessment not found');
    }

    const membership = await assessmentsRepository.findOrgMembership(assessment.organizationId, userId);
    if (!membership) {
      throw new AppError(403, 'FORBIDDEN', 'Cross-organization access denied');
    }

    const invites = await assessmentsRepository.getReportData(assessmentId);
    return invites.map((inv) => ({
      candidateEmail: inv.email,
      candidateName: inv.attempt?.user.name ?? null,
      status: inv.attempt?.status ?? inv.status,
      totalScore: inv.attempt?.totalScore ?? 0,
      startedAt: inv.attempt?.startedAt ? inv.attempt.startedAt.toISOString() : null,
      submittedAt: inv.attempt?.submittedAt ? inv.attempt.submittedAt.toISOString() : null,
    }));
  },

  toCsv(rows: AssessmentReportRow[]): string {
    const header = 'candidateEmail,candidateName,status,totalScore,startedAt,submittedAt';
    const escape = (val: string | number | null) => {
      if (val === null || val === undefined) return '';
      const str = String(val);
      return str.includes(',') || str.includes('"') ? `"${str.replace(/"/g, '""')}"` : str;
    };

    const lines = rows.map((row) =>
      [
        escape(row.candidateEmail),
        escape(row.candidateName),
        escape(row.status),
        escape(row.totalScore),
        escape(row.startedAt),
        escape(row.submittedAt),
      ].join(','),
    );

    return [header, ...lines].join('\n');
  },

  async logIntegrityEvent(
    userId: string,
    assessmentId: string,
    input: IntegrityEventInput,
  ) {
    const attempt = await assessmentsRepository.findAttempt(assessmentId, userId);
    if (!attempt || attempt.status !== AttemptStatus.IN_PROGRESS) {
      throw new AppError(404, 'NOT_FOUND', 'Active assessment attempt not found');
    }

    await assessmentsRepository.createIntegrityEvent(attempt.id, input.eventType, input.metadata);
    return { logged: true };
  },

  async inviteBulk(userId: string, assessmentId: string, input: BulkInviteInput) {
    const assessment = await assessmentsRepository.findById(assessmentId);
    if (!assessment) {
      throw new AppError(404, 'NOT_FOUND', 'Assessment not found');
    }

    const membership = await assessmentsRepository.findOrgMembership(assessment.organizationId, userId);
    if (!membership) {
      throw new AppError(403, 'FORBIDDEN', 'Cross-organization access denied');
    }

    const expiresAt = new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000);
    const uniqueEmails = Array.from(new Set(input.emails.map((e) => e.toLowerCase())));
    const invites: Array<{ email: string; inviteToken: string }> = [];
    let skippedCount = 0;

    for (const email of uniqueEmails) {
      const existing = await assessmentsRepository.findInviteByEmail(assessmentId, email);
      if (existing && existing.status !== InviteStatus.REVOKED) {
        skippedCount += 1;
        continue;
      }

      const rawToken = generateOpaqueToken();
      await assessmentsRepository.createInvite({
        assessmentId,
        email,
        tokenHash: hashToken(rawToken),
        expiresAt,
      });

      await notificationQueue.add('assessment-invite', {
        userId,
        channel: 'EMAIL',
        type: 'ASSESSMENT_INVITE',
        title: `Assessment Invitation: ${assessment.title}`,
        body: `You have been invited to take ${assessment.title}.`,
        metadata: { assessmentId, candidateEmail: email, inviteToken: rawToken },
      });

      invites.push({ email, inviteToken: rawToken });
    }

    await recordAuditLog({
      actorId: userId,
      action: 'assessment.bulk_invite',
      entityType: 'assessment',
      entityId: assessmentId,
      metadata: { invitedCount: invites.length, skippedCount },
    });

    return {
      invitedCount: invites.length,
      skippedCount,
      invites,
    };
  },

  async saveSnapshot(userId: string, assessmentId: string, input: CodeSnapshotInput) {
    const attempt = await assessmentsRepository.findAttempt(assessmentId, userId);
    if (!attempt || attempt.status !== AttemptStatus.IN_PROGRESS) {
      throw new AppError(404, 'NOT_FOUND', 'Active assessment attempt not found');
    }

    const snapshot = await assessmentsRepository.createCodeSnapshot({
      attemptId: attempt.id,
      problemId: input.problemId,
      language: input.language,
      sourceCode: input.sourceCode,
    });

    return {
      id: snapshot.id,
      attemptId: snapshot.attemptId,
      problemId: snapshot.problemId,
      language: snapshot.language,
      createdAt: snapshot.capturedAt.toISOString(),
    };
  },

  async listAttempts(userId: string, assessmentId: string) {
    const assessment = await assessmentsRepository.findById(assessmentId);
    if (!assessment) {
      throw new AppError(404, 'NOT_FOUND', 'Assessment not found');
    }

    const membership = await assessmentsRepository.findOrgMembership(assessment.organizationId, userId);
    if (!membership) {
      throw new AppError(403, 'FORBIDDEN', 'Cross-organization access denied');
    }

    const attempts = await assessmentsRepository.listAttemptsByAssessment(assessmentId);
    return attempts.map((a) => ({
      id: a.id,
      userId: a.userId,
      candidateName: a.user.name,
      candidateEmail: a.user.email,
      status: a.status,
      totalScore: a.totalScore,
      startedAt: a.startedAt.toISOString(),
    }));
  },

  async getPlayback(userId: string, assessmentId: string, attemptId: string) {
    const assessment = await assessmentsRepository.findById(assessmentId);
    if (!assessment) {
      throw new AppError(404, 'NOT_FOUND', 'Assessment not found');
    }

    const membership = await assessmentsRepository.findOrgMembership(assessment.organizationId, userId);
    if (!membership) {
      throw new AppError(403, 'FORBIDDEN', 'Cross-organization access denied');
    }

    const attempt = await assessmentsRepository.findAttemptById(attemptId);
    if (!attempt || attempt.assessmentId !== assessmentId) {
      throw new AppError(404, 'NOT_FOUND', 'Assessment attempt not found');
    }

    const snapshots = await assessmentsRepository.listCodeSnapshots(attemptId);
    return snapshots.map((s) => ({
      id: s.id,
      attemptId: s.attemptId,
      problemId: s.problemId,
      language: s.language,
      sourceCode: s.sourceCode,
      createdAt: s.capturedAt.toISOString(),
    }));
  },

  async createMcq(userId: string, assessmentId: string, input: CreateMcqInput) {
    const assessment = await assessmentsRepository.findById(assessmentId);
    if (!assessment) {
      throw new AppError(404, 'NOT_FOUND', 'Assessment not found');
    }

    const membership = await assessmentsRepository.findOrgMembership(assessment.organizationId, userId);
    if (!membership) {
      throw new AppError(403, 'FORBIDDEN', 'Cross-organization access denied');
    }

    if (input.correctIndex >= input.options.length) {
      throw new AppError(400, 'VALIDATION_ERROR', 'correctIndex must be within options bounds');
    }

    const created = await assessmentsRepository.createMcq({
      assessmentId,
      question: input.question,
      options: input.options,
      correctIndex: input.correctIndex,
      points: input.points,
    });

    return {
      id: created.id,
      assessmentId: created.assessmentId,
      question: created.question,
      options: created.options,
      points: created.points,
      createdAt: created.createdAt.toISOString(),
    };
  },

  async listMcqs(assessmentId: string) {
    const assessment = await assessmentsRepository.findById(assessmentId);
    if (!assessment) {
      throw new AppError(404, 'NOT_FOUND', 'Assessment not found');
    }

    const mcqs = await assessmentsRepository.listPublicMcqs(assessmentId);
    return mcqs.map((m) => ({
      id: m.id,
      question: m.question,
      options: m.options,
      points: m.points,
    }));
  },

  async answerMcq(userId: string, assessmentId: string, input: AnswerMcqInput) {
    const attempt = await assessmentsRepository.findAttempt(assessmentId, userId);
    if (!attempt || attempt.status !== AttemptStatus.IN_PROGRESS) {
      throw new AppError(404, 'NOT_FOUND', 'Active assessment attempt not found');
    }

    const mcq = await assessmentsRepository.findMcqById(input.mcqId);
    if (!mcq || mcq.assessmentId !== assessmentId) {
      throw new AppError(404, 'NOT_FOUND', 'MCQ not found for this assessment');
    }

    const existingEvents = await assessmentsRepository.findMcqAnswerEvents(attempt.id);
    const alreadyAnswered = existingEvents.some(
      (ev) => (ev.metadata as { mcqId?: string } | null)?.mcqId === input.mcqId,
    );

    if (alreadyAnswered) {
      throw new AppError(409, 'CONFLICT', 'MCQ already answered');
    }

    const isCorrect = input.selectedIndex === mcq.correctIndex;
    const pointsAwarded = isCorrect ? mcq.points : 0;

    await assessmentsRepository.createIntegrityEvent(attempt.id, 'MCQ_ANSWER', {
      mcqId: mcq.id,
      selectedIndex: input.selectedIndex,
      isCorrect,
      pointsAwarded,
    });

    if (pointsAwarded > 0) {
      await assessmentsRepository.incrementAttemptScore(attempt.id, pointsAwarded);
    }

    return {
      mcqId: mcq.id,
      recorded: true,
      pointsAwarded,
    };
  },
};

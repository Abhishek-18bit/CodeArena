import {
  ExecutionMode,
  Language,
  RoleName,
  type SubmissionBenchmarkData,
  Verdict,
} from '@codearena/shared-types';
import { SubmissionLanguage as PrismaLanguage, ExecutionMode as PrismaMode } from '@prisma/client';
import { submissionQueue } from '../../queues/submission.queue.js';
import { AppError } from '../../shared/errors.js';
import { submissionsRepository } from './submissions.repository.js';
import type { RunCodeInput, SubmissionListQuery, SubmitCodeInput } from './submissions.schema.js';

function toPrismaLanguage(language: Language): PrismaLanguage {
  switch (language) {
    case Language.CPP:
      return PrismaLanguage.CPP;
    case Language.JAVA:
      return PrismaLanguage.JAVA;
    case Language.PYTHON:
      return PrismaLanguage.PYTHON;
    case Language.JAVASCRIPT:
      return PrismaLanguage.JAVASCRIPT;
    case Language.GO:
      return PrismaLanguage.GO;
    case Language.RUST:
      return PrismaLanguage.RUST;
    case Language.TYPESCRIPT:
      return PrismaLanguage.TYPESCRIPT;
    case Language.SQL:
      return PrismaLanguage.SQL;
  }
}

function fromPrismaLanguage(language: PrismaLanguage): Language {
  switch (language) {
    case PrismaLanguage.CPP:
      return Language.CPP;
    case PrismaLanguage.JAVA:
      return Language.JAVA;
    case PrismaLanguage.PYTHON:
      return Language.PYTHON;
    case PrismaLanguage.JAVASCRIPT:
      return Language.JAVASCRIPT;
    case PrismaLanguage.GO:
      return Language.GO;
    case PrismaLanguage.RUST:
      return Language.RUST;
    case PrismaLanguage.TYPESCRIPT:
      return Language.TYPESCRIPT;
    case PrismaLanguage.SQL:
      return Language.SQL;
  }
}

export const submissionsService = {
  async run(userId: string, input: RunCodeInput) {
    const problem = await submissionsRepository.findPublishedProblemById(input.problemId);
    if (!problem) {
      throw new AppError(404, 'NOT_FOUND', 'Problem not found');
    }

    const created = await submissionsRepository.createSubmission({
      userId,
      problemId: problem.id,
      problemVersionId: problem.currentVersionId,
      mode: PrismaMode.RUN,
      language: toPrismaLanguage(input.language),
      sourceCode: input.sourceCode,
      stdin: input.stdin,
    });

    await submissionQueue.add('evaluate', {
      submissionId: created.id,
      userId,
      problemId: problem.id,
      mode: ExecutionMode.RUN,
      language: input.language,
      sourceCode: input.sourceCode,
      stdin: input.stdin,
    });

    return {
      submissionId: created.id,
      status: Verdict.PENDING,
    };
  },

  async submit(userId: string, input: SubmitCodeInput) {
    const problem = await submissionsRepository.findPublishedProblemById(input.problemId);
    if (!problem) {
      throw new AppError(404, 'NOT_FOUND', 'Problem not found');
    }

    if (input.contestId) {
      const contest = await submissionsRepository.findActiveContestParticipation(
        input.contestId,
        userId,
        problem.id,
      );
      if (!contest) {
        throw new AppError(403, 'FORBIDDEN', 'You are not registered for this contest or problem');
      }
      const now = Date.now();
      if (now < contest.startsAt.getTime() || now > contest.endsAt.getTime()) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Contest is not currently live');
      }
    }

    const created = await submissionsRepository.createSubmission({
      userId,
      problemId: problem.id,
      problemVersionId: problem.currentVersionId,
      contestId: input.contestId,
      mode: PrismaMode.SUBMIT,
      language: toPrismaLanguage(input.language),
      sourceCode: input.sourceCode,
    });

    await submissionQueue.add('evaluate', {
      submissionId: created.id,
      userId,
      problemId: problem.id,
      contestId: input.contestId,
      mode: ExecutionMode.SUBMIT,
      language: input.language,
      sourceCode: input.sourceCode,
    });

    return {
      submissionId: created.id,
      status: Verdict.PENDING,
    };
  },

  async list(userId: string, query: SubmissionListQuery) {
    const { total, items } = await submissionsRepository.listByUser(userId, query);

    return {
      items: items.map((s) => ({
        id: s.id,
        problemId: s.problemId,
        mode: s.mode as ExecutionMode,
        language: fromPrismaLanguage(s.language),
        verdict: s.verdict as Verdict,
        executionTimeMs: s.executionTimeMs,
        memoryKb: s.memoryKb,
        createdAt: s.createdAt.toISOString(),
      })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  },

  async getById(userId: string, submissionId: string) {
    const submission = await submissionsRepository.findById(submissionId);
    if (!submission) {
      throw new AppError(404, 'NOT_FOUND', 'Submission not found');
    }
    if (submission.userId !== userId) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have access to this submission');
    }

    return {
      id: submission.id,
      problemId: submission.problemId,
      mode: submission.mode as ExecutionMode,
      language: fromPrismaLanguage(submission.language),
      sourceCode: submission.sourceCode,
      stdin: submission.stdin,
      verdict: submission.verdict as Verdict,
      executionTimeMs: submission.executionTimeMs,
      memoryKb: submission.memoryKb,
      compileOutput: submission.compileOutput,
      createdAt: submission.createdAt.toISOString(),
    };
  },

  async getResults(userId: string, submissionId: string) {
    const submission = await submissionsRepository.findById(submissionId);
    if (!submission) {
      throw new AppError(404, 'NOT_FOUND', 'Submission not found');
    }
    if (submission.userId !== userId) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have access to this submission');
    }

    const results = await submissionsRepository.findResultsBySubmissionId(submissionId);

    return results.map((r) => {
      const isHidden = r.testCase?.isHidden ?? false;
      return {
        id: r.id,
        testCaseId: r.testCaseId,
        isHidden,
        verdict: r.verdict as Verdict,
        executionTimeMs: r.executionTimeMs,
        memoryKb: r.memoryKb,
        // Never leak hidden test-case stdout/stderr
        stdout: isHidden ? null : r.stdout,
        stderr: isHidden ? null : r.stderr,
      };
    });
  },

  async listReviews(userId: string, roles: RoleName[], submissionId: string) {
    const submission = await submissionsRepository.findById(submissionId);
    if (!submission) {
      throw new AppError(404, 'NOT_FOUND', 'Submission not found');
    }
    const isTeacher =
      roles.includes(RoleName.TEACHER) ||
      roles.includes(RoleName.INSTITUTION_ADMIN) ||
      roles.includes(RoleName.PLATFORM_ADMIN);
    if (submission.userId !== userId && !isTeacher) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have access to these reviews');
    }

    const reviews = await submissionsRepository.listReviews(submissionId);
    return reviews.map((r) => ({
      id: r.id,
      submissionId: r.submissionId,
      teacherId: r.teacherId,
      teacherName: r.teacher.name,
      comment: r.comment,
      createdAt: r.createdAt.toISOString(),
    }));
  },

  async addReview(teacherId: string, submissionId: string, comment: string) {
    const submission = await submissionsRepository.findById(submissionId);
    if (!submission) {
      throw new AppError(404, 'NOT_FOUND', 'Submission not found');
    }

    const created = await submissionsRepository.createReview(submissionId, teacherId, comment);
    return {
      id: created.id,
      submissionId: created.submissionId,
      teacherId: created.teacherId,
      teacherName: created.teacher.name,
      comment: created.comment,
      createdAt: created.createdAt.toISOString(),
    };
  },

  async getBenchmarks(userId: string, submissionId: string): Promise<SubmissionBenchmarkData> {
    const submission = await submissionsRepository.findById(submissionId);
    if (!submission) {
      throw new AppError(404, 'NOT_FOUND', 'Submission not found');
    }
    if (submission.userId !== userId) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have access to this submission');
    }
    if (submission.verdict !== 'ACCEPTED') {
      throw new AppError(400, 'VALIDATION_ERROR', 'Benchmarks are available for accepted submissions only');
    }

    const peerRows = await submissionsRepository.findAcceptedMetricsForBenchmark(
      submission.problemId,
      submission.language,
    );

    const times = peerRows
      .map((r) => r.executionTimeMs ?? 0)
      .sort((a, b) => a - b);
    const memories = peerRows
      .map((r) => r.memoryKb ?? 0)
      .sort((a, b) => a - b);

    const userTime = submission.executionTimeMs ?? 0;
    const userMem = submission.memoryKb ?? 0;
    const total = Math.max(1, peerRows.length);

    const slowerOrEqualCount = times.filter((t) => t >= userTime).length;
    const heavierOrEqualCount = memories.filter((m) => m >= userMem).length;

    const runtimePercentile = Math.round((slowerOrEqualCount / total) * 100);
    const memoryPercentile = Math.round((heavierOrEqualCount / total) * 100);
    const fastestMs = times[0] ?? userTime;
    const medianMs = times[Math.floor(times.length / 2)] ?? userTime;

    const maxTime = Math.max(fastestMs + 5, times[times.length - 1] ?? userTime);
    const bucketCount = 5;
    const step = Math.max(1, Math.ceil((maxTime - fastestMs + 1) / bucketCount));

    const histogram = Array.from({ length: bucketCount }, (_, idx) => {
      const start = fastestMs + idx * step;
      const end = start + step - 1;
      const count = times.filter((t) => t >= start && t <= end).length;
      const isUserBucket = userTime >= start && userTime <= end;
      return {
        rangeLabel: `${start}-${end}ms`,
        count,
        isUserBucket,
      };
    });

    return {
      submissionId: submission.id,
      language: fromPrismaLanguage(submission.language),
      executionTimeMs: userTime,
      memoryKb: userMem,
      runtimePercentile,
      memoryPercentile,
      fastestMs,
      medianMs,
      sampleCount: peerRows.length,
      histogram,
    };
  },
};

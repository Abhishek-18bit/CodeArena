import { ExecutionMode, Language, Verdict, type SubmissionJobPayload } from '@codearena/shared-types';
import { DuelStatus, PrismaClient, Verdict as PrismaVerdict } from '@prisma/client';
import { Worker } from 'bullmq';
import type Redis from 'ioredis';
import { FallbackExecutionAdapter, type CodeExecutionAdapter } from './judge0.adapter.js';
import { publishRealtimeEvent } from './realtime.publisher.js';

const prisma = new PrismaClient();

function toPrismaVerdict(verdict: Verdict): PrismaVerdict {
  return verdict as unknown as PrismaVerdict;
}

export function createExecutionWorker(
  connection: Redis,
  adapter: CodeExecutionAdapter = new FallbackExecutionAdapter(
    process.env.JUDGE0_BASE_URL || 'http://localhost:2358',
    process.env.JUDGE0_API_KEY || undefined,
  ),
) {
  const worker = new Worker<SubmissionJobPayload>(
    'submission',
    async (job) => {
      const { submissionId, userId, problemId, contestId, mode, language, sourceCode, stdin } =
        job.data;

      await publishRealtimeEvent(connection, {
        room: `user:${userId}`,
        event: 'submission:status',
        payload: { submissionId, status: 'RUNNING' },
      });

      const problem = await prisma.problem.findUnique({
        where: { id: problemId },
        include: {
          testCases: {
            orderBy: { orderIndex: 'asc' },
          },
        },
      });

      if (!problem) {
        await prisma.submission.update({
          where: { id: submissionId },
          data: { verdict: PrismaVerdict.INTERNAL_ERROR },
        });
        await publishRealtimeEvent(connection, {
          room: `user:${userId}`,
          event: 'submission:completed',
          payload: { submissionId, verdict: Verdict.INTERNAL_ERROR, executionTimeMs: 0, memoryKb: 0 },
        });
        return;
      }

      const cpuTimeLimitSec = Math.max(1, Math.ceil(problem.timeLimitMs / 1000));

      const sqlPrefix =
        language === Language.SQL && problem.sqlSetupSql ? `${problem.sqlSetupSql}\n` : '';

      if (mode === ExecutionMode.RUN) {
        const baseStdin = stdin ?? problem.testCases.find((tc) => !tc.isHidden)?.input ?? '';
        const result = await adapter.execute({
          language,
          sourceCode,
          stdin: sqlPrefix ? `${sqlPrefix}${baseStdin}` : baseStdin,
          cpuTimeLimitSec,
          memoryLimitKb: problem.memoryLimitKb,
        });

        await prisma.$transaction([
          prisma.submissionResult.create({
            data: {
              submissionId,
              verdict: toPrismaVerdict(result.verdict),
              executionTimeMs: result.executionTimeMs,
              memoryKb: result.memoryKb,
              stdout: result.stdout,
              stderr: result.stderr,
            },
          }),
          prisma.submission.update({
            where: { id: submissionId },
            data: {
              verdict: toPrismaVerdict(result.verdict),
              executionTimeMs: result.executionTimeMs,
              memoryKb: result.memoryKb,
              compileOutput: result.compileOutput,
            },
          }),
        ]);

        await publishRealtimeEvent(connection, {
          room: `user:${userId}`,
          event: 'submission:completed',
          payload: {
            submissionId,
            verdict: result.verdict,
            executionTimeMs: result.executionTimeMs ?? 0,
            memoryKb: result.memoryKb ?? 0,
          },
        });
        return;
      }

      let overallVerdict = Verdict.ACCEPTED;
      let maxTimeMs = 0;
      let maxMemoryKb = 0;
      let compileOutput: string | null = null;

      const resultRows: Array<{
        submissionId: string;
        testCaseId: string;
        verdict: PrismaVerdict;
        executionTimeMs: number | null;
        memoryKb: number | null;
        stdout: string | null;
        stderr: string | null;
      }> = [];

      for (const tc of problem.testCases) {
        const result = await adapter.execute({
          language,
          sourceCode,
          stdin: sqlPrefix ? `${sqlPrefix}${tc.input}` : tc.input,
          expectedOutput: tc.expectedOutput,
          cpuTimeLimitSec,
          memoryLimitKb: problem.memoryLimitKb,
        });

        maxTimeMs = Math.max(maxTimeMs, result.executionTimeMs ?? 0);
        maxMemoryKb = Math.max(maxMemoryKb, result.memoryKb ?? 0);
        if (result.compileOutput) compileOutput = result.compileOutput;

        resultRows.push({
          submissionId,
          testCaseId: tc.id,
          verdict: toPrismaVerdict(result.verdict),
          executionTimeMs: result.executionTimeMs,
          memoryKb: result.memoryKb,
          stdout: result.stdout,
          stderr: result.stderr,
        });

        if (result.verdict !== Verdict.ACCEPTED && overallVerdict === Verdict.ACCEPTED) {
          overallVerdict = result.verdict;
        }
      }

      const today = new Date();
      const activityDate = new Date(
        Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()),
      );
      const isAccepted = overallVerdict === Verdict.ACCEPTED;

      await prisma.$transaction([
        prisma.submissionResult.createMany({ data: resultRows }),
        prisma.submission.update({
          where: { id: submissionId },
          data: {
            verdict: toPrismaVerdict(overallVerdict),
            executionTimeMs: maxTimeMs,
            memoryKb: maxMemoryKb,
            compileOutput,
          },
        }),
        prisma.userActivity.upsert({
          where: { userId_activityDate: { userId, activityDate } },
          update: {
            submissionsCount: { increment: 1 },
            ...(isAccepted ? { acceptedCount: { increment: 1 } } : {}),
          },
          create: {
            userId,
            activityDate,
            submissionsCount: 1,
            acceptedCount: isAccepted ? 1 : 0,
          },
        }),
        prisma.userActivityEvent.create({
          data: {
            userId,
            eventType: isAccepted ? 'SUBMISSION_ACCEPTED' : 'SUBMISSION_ATTEMPTED',
            entityId: submissionId,
          },
        }),
        ...(isAccepted
          ? [
              prisma.user.update({
                where: { id: userId },
                data: { xp: { increment: 10 } },
              }),
            ]
          : []),
      ]);

      await publishRealtimeEvent(connection, {
        room: `user:${userId}`,
        event: 'submission:completed',
        payload: {
          submissionId,
          verdict: overallVerdict,
          executionTimeMs: maxTimeMs,
          memoryKb: maxMemoryKb,
        },
      });

      if (contestId) {
        const contest = await prisma.contest.findUnique({
          where: { id: contestId },
          include: {
            problems: { where: { problemId } },
          },
        });
        const contestProblem = contest?.problems[0];

        if (contest && contestProblem) {
          const priorAccepted = await prisma.contestSubmissionEntry.findFirst({
            where: { contestId, userId, problemId, isAccepted: true },
          });

          if (!priorAccepted) {
            const wrongCount = await prisma.contestSubmissionEntry.count({
              where: { contestId, userId, problemId, isAccepted: false },
            });
            const minutesSinceStart = Math.max(
              0,
              Math.floor((Date.now() - contest.startsAt.getTime()) / 60_000),
            );
            const penaltyMinutes = isAccepted
              ? minutesSinceStart + wrongCount * contest.penaltyPerWrongMinutes
              : 0;
            const pointsAwarded = isAccepted ? contestProblem.points : 0;

            await prisma.$transaction([
              prisma.contestSubmissionEntry.create({
                data: {
                  contestId,
                  userId,
                  problemId,
                  submissionId,
                  isAccepted,
                  pointsAwarded,
                  penaltyMinutes,
                },
              }),
              ...(isAccepted
                ? [
                    prisma.contestParticipant.update({
                      where: { contestId_userId: { contestId, userId } },
                      data: {
                        score: { increment: pointsAwarded },
                        solvedCount: { increment: 1 },
                        penaltyMinutes: { increment: penaltyMinutes },
                      },
                    }),
                  ]
                : []),
            ]);

            if (isAccepted) {
              await publishRealtimeEvent(connection, {
                room: `contest:${contestId}`,
                event: 'contest:leaderboard',
                payload: { contestId, updatedAt: new Date().toISOString() },
              });
            }
          }
        }
      }

      if (isAccepted) {
        await checkAndUnlockAchievements(connection, userId);
        await checkAndCompleteLiveDuel(connection, userId, problemId);
      }
    },
    { connection, concurrency: 5 },
  );

  worker.on('failed', async (job, err) => {
    console.error(`[workers:execution] Job ${job?.id} failed:`, err.message);
    if (!job) return;

    const maxAttempts = job.opts.attempts ?? 1;
    if (job.attemptsMade >= maxAttempts) {
      try {
        await prisma.submission.update({
          where: { id: job.data.submissionId },
          data: { verdict: PrismaVerdict.INTERNAL_ERROR },
        });
        await publishRealtimeEvent(connection, {
          room: `user:${job.data.userId}`,
          event: 'submission:completed',
          payload: {
            submissionId: job.data.submissionId,
            verdict: Verdict.INTERNAL_ERROR,
            executionTimeMs: 0,
            memoryKb: 0,
          },
        });
      } catch (handlerErr) {
        console.error('[workers:execution] Failed to record terminal failure:', handlerErr);
      }
    }
  });

  return worker;
}

async function unlockAchievementIfEarned(
  connection: Redis,
  userId: string,
  code: string,
): Promise<void> {
  const achievement = await prisma.achievement.findUnique({ where: { code } });
  if (!achievement) return;

  const existing = await prisma.userAchievement.findUnique({
    where: { userId_achievementId: { userId, achievementId: achievement.id } },
  });
  if (existing) return;

  await prisma.userAchievement.create({
    data: { userId, achievementId: achievement.id },
  });

  const notif = await prisma.notification.create({
    data: {
      userId,
      type: 'ACHIEVEMENT_UNLOCKED',
      title: `Achievement Unlocked: ${achievement.icon} ${achievement.title}`,
      body: achievement.description,
    },
  });

  await publishRealtimeEvent(connection, {
    room: `user:${userId}`,
    event: 'notification:new',
    payload: {
      id: notif.id,
      type: notif.type,
      title: notif.title,
      body: notif.body,
      createdAt: notif.createdAt.toISOString(),
    },
  });
}

async function checkAndUnlockAchievements(connection: Redis, userId: string): Promise<void> {
  const solvedProblems = await prisma.submission.findMany({
    where: { userId, mode: ExecutionMode.SUBMIT, verdict: PrismaVerdict.ACCEPTED },
    select: { problemId: true },
    distinct: ['problemId'],
  });

  if (solvedProblems.length >= 1) {
    await unlockAchievementIfEarned(connection, userId, 'FIRST_SOLVE');
  }
  if (solvedProblems.length >= 10) {
    await unlockAchievementIfEarned(connection, userId, 'SOLVER_10');
  }

  const recentDays = await prisma.userActivity.findMany({
    where: { userId, submissionsCount: { gt: 0 } },
    orderBy: { activityDate: 'desc' },
    take: 5,
  });
  if (recentDays.length >= 5) {
    await unlockAchievementIfEarned(connection, userId, 'STREAK_5');
  }
}

async function checkAndCompleteLiveDuel(
  connection: Redis,
  userId: string,
  problemId: string,
): Promise<void> {
  const liveDuel = await prisma.duel.findFirst({
    where: {
      problemId,
      status: DuelStatus.LIVE,
      OR: [{ creatorId: userId }, { opponentId: userId }],
    },
  });
  if (!liveDuel) return;

  await prisma.duel.update({
    where: { id: liveDuel.id },
    data: {
      status: DuelStatus.COMPLETED,
      winnerId: userId,
      endedAt: new Date(),
    },
  });

  await publishRealtimeEvent(connection, {
    room: `duel:${liveDuel.id}`,
    event: 'duel:completed',
    payload: { duelId: liveDuel.id, winnerId: userId },
  });
}

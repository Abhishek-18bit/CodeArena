import { RoleName } from '@codearena/shared-types';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { checkDatabaseHealth } from './config/database.js';
import { env } from './config/environment.js';
import { checkRedisHealth } from './config/redis.js';
import { authenticate } from './middleware/authenticate.js';
import { authorize } from './middleware/authorize.js';
import { errorHandler } from './middleware/errorHandler.js';
import { aiRouter } from './modules/ai/ai.routes.js';
import { analyticsRouter } from './modules/analytics/analytics.routes.js';
import { assessmentsRouter } from './modules/assessments/assessments.routes.js';
import { auditRouter } from './modules/audit/audit.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { classroomsRouter } from './modules/classrooms/classrooms.routes.js';
import { contestsRouter } from './modules/contests/contests.routes.js';
import { discussionsRouter } from './modules/discussions/discussions.routes.js';
import { duelsRouter } from './modules/duels/duels.routes.js';
import { interviewsRouter } from './modules/interviews/interviews.routes.js';
import { notificationsRouter } from './modules/notifications/notifications.routes.js';
import { organizationsRouter } from './modules/organizations/organizations.routes.js';
import { problemsRouter } from './modules/problems/problems.routes.js';
import { submissionsRouter } from './modules/submissions/submissions.routes.js';
import { tracksRouter } from './modules/tracks/tracks.routes.js';
import { usersRouter } from './modules/users/users.routes.js';
import { notificationQueue } from './queues/notification.queue.js';
import { submissionQueue } from './queues/submission.queue.js';
import { sendSuccess } from './shared/response.js';

export function createApp(): Express {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigins,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/v1/health', async (_req, res) => {
    const [postgresOk, redisOk] = await Promise.all([
      checkDatabaseHealth(),
      checkRedisHealth(),
    ]);

    const status = postgresOk && redisOk ? 'ok' : 'degraded';
    return sendSuccess(res, status === 'ok' ? 200 : 503, 'Health check', {
      status,
      timestamp: new Date().toISOString(),
      services: {
        postgres: postgresOk ? 'up' : 'down',
        redis: redisOk ? 'up' : 'down',
      },
    });
  });

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/users', usersRouter);
  app.use('/api/v1/problems', problemsRouter);
  app.use('/api/v1/submissions', submissionsRouter);
  app.use('/api/v1/notifications', notificationsRouter);
  app.use('/api/v1/analytics', analyticsRouter);
  app.use('/api/v1/contests', contestsRouter);
  app.use('/api/v1/organizations', organizationsRouter);
  app.use('/api/v1/assessments', assessmentsRouter);
  app.use('/api/v1/ai', aiRouter);
  app.use('/api/v1/discussions', discussionsRouter);
  app.use('/api/v1/duels', duelsRouter);
  app.use('/api/v1/classrooms', classroomsRouter);
  app.use('/api/v1/tracks', tracksRouter);
  app.use('/api/v1/audit-logs', auditRouter);
  app.use('/api/v1/interviews', interviewsRouter);

  app.get(
    '/api/v1/metrics',
    authenticate,
    authorize(RoleName.PLATFORM_ADMIN, RoleName.INSTITUTION_ADMIN),
    async (_req, res, next) => {
      try {
        const mem = process.memoryUsage();
        const [submission, notification] = await Promise.all([
          submissionQueue.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed'),
          notificationQueue.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed'),
        ]);

        return sendSuccess(res, 200, 'System metrics', {
          uptimeSeconds: Math.floor(process.uptime()),
          memoryRssMb: Math.round((mem.rss / 1024 / 1024) * 100) / 100,
          heapUsedMb: Math.round((mem.heapUsed / 1024 / 1024) * 100) / 100,
          queues: {
            submission: {
              waiting: submission.waiting ?? 0,
              active: submission.active ?? 0,
              completed: submission.completed ?? 0,
              failed: submission.failed ?? 0,
              delayed: submission.delayed ?? 0,
            },
            notification: {
              waiting: notification.waiting ?? 0,
              active: notification.active ?? 0,
              completed: notification.completed ?? 0,
              failed: notification.failed ?? 0,
              delayed: notification.delayed ?? 0,
            },
          },
          timestamp: new Date().toISOString(),
        });
      } catch (err) {
        next(err);
      }
    },
  );

  app.use(errorHandler);

  return app;
}

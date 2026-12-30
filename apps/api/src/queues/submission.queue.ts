import { Queue } from 'bullmq';
import type { SubmissionJobPayload } from '@codearena/shared-types';
import { redis } from '../config/redis.js';

export const SUBMISSION_QUEUE_NAME = 'submission';

export const submissionQueue = new Queue<SubmissionJobPayload>(SUBMISSION_QUEUE_NAME, {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 1000,
    },
    removeOnComplete: 100,
    removeOnFail: 500,
  },
});

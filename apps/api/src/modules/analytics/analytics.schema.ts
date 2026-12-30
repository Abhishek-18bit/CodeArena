import { z } from 'zod';

export const activityQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30),
});

export type ActivityQuery = z.infer<typeof activityQuerySchema>;

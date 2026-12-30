import { z } from 'zod';

export const auditLogQuerySchema = z.object({
  action: z.string().optional(),
  actorId: z.string().uuid().optional(),
  entityType: z.string().optional(),
  format: z.enum(['json', 'csv']).default('json'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export type AuditLogQuery = z.infer<typeof auditLogQuerySchema>;

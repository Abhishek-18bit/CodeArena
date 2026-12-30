import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import type { AuditLogQuery } from './audit.schema.js';

export interface CreateAuditLogInput {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
}

export const auditRepository = {
  create(input: CreateAuditLogInput) {
    return prisma.auditLog.create({
      data: {
        userId: input.actorId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });
  },

  async list(query: AuditLogQuery) {
    const where: Prisma.AuditLogWhereInput = {
      ...(query.action ? { action: { contains: query.action, mode: 'insensitive' } } : {}),
      ...(query.actorId ? { userId: query.actorId } : {}),
      ...(query.entityType ? { entityType: query.entityType } : {}),
    };

    const skip = (query.page - 1) * query.limit;

    const [total, items] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: { id: true, name: true, email: true },
          },
        },
      }),
    ]);

    return { total, items };
  },
};

import { auditRepository, type CreateAuditLogInput } from './audit.repository.js';
import type { AuditLogQuery } from './audit.schema.js';

export async function recordAuditLog(input: CreateAuditLogInput): Promise<void> {
  try {
    await auditRepository.create(input);
  } catch (err) {
    console.error('[audit] failed to record audit log:', err);
  }
}

function escapeCsv(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const auditService = {
  async list(query: AuditLogQuery) {
    const { total, items } = await auditRepository.list(query);
    return {
      items: items.map((item) => ({
        id: item.id,
        userId: item.userId,
        actorId: item.userId,
        actorName: item.user?.name ?? null,
        actorEmail: item.user?.email ?? null,
        action: item.action,
        entityType: item.entityType,
        entityId: item.entityId,
        metadata: item.metadata as Record<string, unknown> | null,
        createdAt: item.createdAt.toISOString(),
      })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  },

  async exportCsv(query: AuditLogQuery): Promise<string> {
    const { items } = await this.list({ ...query, page: 1, limit: 200 });
    const header = ['id', 'createdAt', 'actorId', 'actorEmail', 'action', 'entityType', 'entityId', 'metadata'];
    const rows = items.map((item) =>
      [
        escapeCsv(item.id),
        escapeCsv(item.createdAt),
        escapeCsv(item.actorId),
        escapeCsv(item.actorEmail),
        escapeCsv(item.action),
        escapeCsv(item.entityType),
        escapeCsv(item.entityId),
        escapeCsv(item.metadata ? JSON.stringify(item.metadata) : ''),
      ].join(','),
    );
    return [header.join(','), ...rows].join('\n');
  },
};

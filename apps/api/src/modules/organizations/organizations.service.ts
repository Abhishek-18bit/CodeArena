import { RoleName } from '@codearena/shared-types';
import { RoleName as PrismaRoleName } from '@prisma/client';
import { generateOpaqueToken, hashToken } from '../../shared/crypto.js';
import { AppError } from '../../shared/errors.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { organizationsRepository } from './organizations.repository.js';
import type {
  CreateOrgApiKeyInput,
  CreateOrganizationInput,
  CreateOrgWebhookInput,
  OrgBrandingInput,
} from './organizations.schema.js';

async function requireOrgMember(organizationId: string, userId: string) {
  const org = await organizationsRepository.findById(organizationId);
  if (!org) {
    throw new AppError(404, 'NOT_FOUND', 'Organization not found');
  }
  const membership = await organizationsRepository.findMembership(organizationId, userId);
  if (!membership) {
    throw new AppError(403, 'FORBIDDEN', 'Cross-organization access denied');
  }
  return org;
}

export const organizationsService = {
  async listMine(userId: string) {
    const memberships = await organizationsRepository.listForUser(userId);
    return memberships.map((m) => ({
      id: m.organization.id,
      name: m.organization.name,
      slug: m.organization.slug,
      logoUrl: m.organization.logoUrl,
      primaryColor: m.organization.primaryColor,
      ssoDomain: m.organization.ssoDomain,
      ssoProvider: m.organization.ssoProvider,
      role: m.role as RoleName,
    }));
  },

  async create(userId: string, input: CreateOrganizationInput) {
    const existing = await organizationsRepository.findBySlug(input.slug);
    if (existing) {
      throw new AppError(409, 'CONFLICT', 'An organization with this slug already exists');
    }

    const created = await organizationsRepository.createWithOwner({
      name: input.name,
      slug: input.slug,
      userId,
      role: PrismaRoleName.INSTITUTION_ADMIN,
    });

    return {
      id: created.id,
      name: created.name,
      slug: created.slug,
      role: RoleName.INSTITUTION_ADMIN,
    };
  },

  async updateBranding(userId: string, organizationId: string, input: OrgBrandingInput) {
    await requireOrgMember(organizationId, userId);
    const updated = await organizationsRepository.updateBranding(organizationId, input);
    await recordAuditLog({
      actorId: userId,
      action: 'organization.branding_updated',
      entityType: 'organization',
      entityId: organizationId,
      metadata: { ssoDomain: updated.ssoDomain, ssoProvider: updated.ssoProvider },
    });
    return updated;
  },

  async createApiKey(userId: string, organizationId: string, input: CreateOrgApiKeyInput) {
    await requireOrgMember(organizationId, userId);
    const rawKey = `ca_live_${generateOpaqueToken()}`;
    const keyPrefix = rawKey.slice(0, 14);
    const keyHash = hashToken(rawKey);

    const created = await organizationsRepository.createApiKey({
      organizationId,
      name: input.name,
      keyHash,
    });

    await recordAuditLog({
      actorId: userId,
      action: 'organization.api_key_created',
      entityType: 'organization_api_key',
      entityId: created.id,
      metadata: { organizationId, keyPrefix, name: input.name },
    });

    return {
      id: created.id,
      name: created.name,
      keyPrefix,
      rawKey,
      apiKey: rawKey,
      createdAt: created.createdAt.toISOString(),
    };
  },

  async listWebhooks(userId: string, organizationId: string) {
    await requireOrgMember(organizationId, userId);
    const items = await organizationsRepository.listWebhooks(organizationId);
    return items.map((w) => ({
      ...w,
      createdAt: w.createdAt.toISOString(),
    }));
  },

  async createWebhook(userId: string, organizationId: string, input: CreateOrgWebhookInput) {
    await requireOrgMember(organizationId, userId);
    const rawSecret = `whsec_${generateOpaqueToken()}`;
    const secretHash = hashToken(rawSecret);

    const created = await organizationsRepository.createWebhook({
      organizationId,
      url: input.url,
      events: input.events,
      secretHash,
    });

    await recordAuditLog({
      actorId: userId,
      action: 'organization.webhook_created',
      entityType: 'organization_webhook',
      entityId: created.id,
      metadata: { organizationId, url: input.url, events: input.events },
    });

    return {
      id: created.id,
      url: created.url,
      events: created.events,
      isActive: created.isActive,
      signingSecret: rawSecret,
      secret: rawSecret,
      createdAt: created.createdAt.toISOString(),
    };
  },

  async getSkillMatrix(userId: string, organizationId: string) {
    await requireOrgMember(organizationId, userId);
    const members = await organizationsRepository.getSkillMatrix(organizationId);

    return members.map((m) => {
      const solvedProblems = new Set<string>();
      const topics: Record<string, number> = {};
      const seenProblemTopic = new Set<string>();

      for (const sub of m.user.submissions) {
        solvedProblems.add(sub.problemId);
        for (const pt of sub.problem.problemTags) {
          const key = `${sub.problemId}:${pt.tag.name}`;
          if (!seenProblemTopic.has(key)) {
            seenProblemTopic.add(key);
            topics[pt.tag.name] = (topics[pt.tag.name] ?? 0) + 1;
          }
        }
      }

      return {
        userId: m.user.id,
        name: m.user.name,
        email: m.user.email,
        role: m.role,
        solvedCount: solvedProblems.size,
        topics,
      };
    });
  },
};

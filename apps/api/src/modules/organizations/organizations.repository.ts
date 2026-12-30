import { RoleName as PrismaRoleName, Verdict } from '@prisma/client';
import { prisma } from '../../config/database.js';
import type { OrgBrandingInput } from './organizations.schema.js';

export const organizationsRepository = {
  findBySlug(slug: string) {
    return prisma.organization.findUnique({ where: { slug } });
  },

  findById(id: string) {
    return prisma.organization.findUnique({ where: { id } });
  },

  findMembership(organizationId: string, userId: string) {
    return prisma.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
    });
  },

  listForUser(userId: string) {
    return prisma.organizationMember.findMany({
      where: { userId },
      include: {
        organization: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  createWithOwner(data: { name: string; slug: string; userId: string; role: PrismaRoleName }) {
    return prisma.organization.create({
      data: {
        name: data.name,
        slug: data.slug,
        members: {
          create: {
            userId: data.userId,
            role: data.role,
          },
        },
      },
      include: {
        members: true,
      },
    });
  },

  updateBranding(id: string, input: OrgBrandingInput) {
    return prisma.organization.update({
      where: { id },
      data: {
        ...(input.logoUrl !== undefined ? { logoUrl: input.logoUrl } : {}),
        ...(input.primaryColor !== undefined ? { primaryColor: input.primaryColor } : {}),
        ...(input.ssoDomain !== undefined ? { ssoDomain: input.ssoDomain } : {}),
        ...(input.ssoProvider !== undefined ? { ssoProvider: input.ssoProvider } : {}),
      },
      select: {
        id: true,
        name: true,
        slug: true,
        logoUrl: true,
        primaryColor: true,
        ssoDomain: true,
        ssoProvider: true,
      },
    });
  },

  createApiKey(data: {
    organizationId: string;
    name: string;
    keyHash: string;
  }) {
    return prisma.organizationApiKey.create({
      data,
      select: {
        id: true,
        name: true,
        createdAt: true,
      },
    });
  },

  listWebhooks(organizationId: string) {
    return prisma.organizationWebhook.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        url: true,
        events: true,
        isActive: true,
        createdAt: true,
      },
    });
  },

  createWebhook(data: {
    organizationId: string;
    url: string;
    events: string[];
    secretHash: string;
  }) {
    return prisma.organizationWebhook.create({
      data,
      select: {
        id: true,
        url: true,
        events: true,
        isActive: true,
        createdAt: true,
      },
    });
  },

  async getSkillMatrix(organizationId: string) {
    const members = await prisma.organizationMember.findMany({
      where: { organizationId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            submissions: {
              where: { verdict: Verdict.ACCEPTED },
              select: {
                problemId: true,
                problem: {
                  select: {
                    problemTags: {
                      select: {
                        tag: { select: { name: true } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    return members;
  },
};

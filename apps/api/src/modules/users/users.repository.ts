import { prisma } from '../../config/database.js';
import type { UpdateProfileInput } from './users.schema.js';

export const usersRepository = {
  findById(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      include: {
        userRoles: {
          include: { role: true },
        },
      },
    });
  },

  findByHandle(handle: string) {
    return prisma.user.findFirst({
      where: {
        handle: {
          equals: handle.trim().toLowerCase(),
          mode: 'insensitive',
        },
      },
      include: {
        userRoles: {
          include: { role: true },
        },
      },
    });
  },

  updateHandleById(userId: string, handle: string, updatedAt: Date) {
    return prisma.user.update({
      where: { id: userId },
      data: {
        handle: handle.trim().toLowerCase(),
        handleUpdatedAt: updatedAt,
      },
      include: {
        userRoles: {
          include: { role: true },
        },
      },
    });
  },

  updateById(userId: string, data: UpdateProfileInput) {
    return prisma.user.update({
      where: { id: userId },
      data,
      include: {
        userRoles: {
          include: { role: true },
        },
      },
    });
  },

  getRatingHistory(userId: string) {
    return prisma.contestParticipant.findMany({
      where: {
        userId,
        ratingAfter: { not: null },
      },
      orderBy: { contest: { endsAt: 'asc' } },
      include: {
        contest: {
          select: { id: true, title: true, endsAt: true },
        },
      },
    });
  },

  async getEducatorStatsRaw(userId: string, sinceDate: Date) {
    const [classrooms, notes, announcements, reviews, interviews] = await Promise.all([
      prisma.classroom.findMany({
        where: { teacherId: userId },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          section: true,
          description: true,
          requiresApproval: true,
          createdAt: true,
          members: {
            where: { status: 'APPROVED' },
            select: { studentId: true },
          },
          assignments: {
            select: {
              problemId: true,
              createdAt: true,
              problem: {
                select: {
                  id: true,
                  difficulty: true,
                  problemTags: {
                    select: {
                      tag: {
                        select: { name: true, slug: true },
                      },
                    },
                  },
                },
              },
            },
          },
          _count: {
            select: {
              notes: true,
              announcements: true,
            },
          },
        },
      }),
      prisma.classroomNote.findMany({
        where: { authorId: userId },
        select: { createdAt: true },
      }),
      prisma.classroomAnnouncement.findMany({
        where: { authorId: userId },
        select: { createdAt: true },
      }),
      prisma.submissionReview.findMany({
        where: { teacherId: userId },
        select: { createdAt: true },
      }),
      prisma.interviewRoom.findMany({
        where: { hostId: userId },
        select: { createdAt: true },
      }),
    ]);

    return {
      classrooms,
      notesCount: notes.length,
      announcementsCount: announcements.length,
      reviewsCount: reviews.length,
      interviewsCount: interviews.length,
      activityDates: [
        ...classrooms.map((c) => c.createdAt),
        ...classrooms.flatMap((c) => c.assignments.map((a) => a.createdAt)),
        ...notes.map((n) => n.createdAt),
        ...announcements.map((a) => a.createdAt),
        ...reviews.map((r) => r.createdAt),
        ...interviews.map((i) => i.createdAt),
      ].filter((dt) => dt >= sinceDate),
    };
  },

  async getSubmissionCountsForProblemsAndStudents(problemIds: string[], studentIds: string[]) {
    if (problemIds.length === 0 || studentIds.length === 0) {
      return { total: 0, accepted: 0 };
    }
    const [total, accepted] = await Promise.all([
      prisma.submission.count({
        where: {
          problemId: { in: problemIds },
          userId: { in: studentIds },
        },
      }),
      prisma.submission.count({
        where: {
          problemId: { in: problemIds },
          userId: { in: studentIds },
          verdict: 'ACCEPTED',
        },
      }),
    ]);
    return { total, accepted };
  },
};

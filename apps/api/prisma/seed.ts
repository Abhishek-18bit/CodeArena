import { Difficulty, PrismaClient, RoleName } from '@prisma/client';

const prisma = new PrismaClient();

const DEFAULT_TOPICS = [
  'Arrays',
  'Strings',
  'Hashing',
  'Sorting',
  'Searching',
  'Linked Lists',
  'Trees',
  'Graphs',
  'Dynamic Programming',
  'Greedy',
  'Stack and Queue',
  'Binary Search',
];

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

async function main() {
  for (const name of Object.values(RoleName)) {
    await prisma.role.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  for (const name of DEFAULT_TOPICS) {
    await prisma.tag.upsert({
      where: { slug: slugify(name) },
      update: { name },
      create: { name, slug: slugify(name) },
    });
  }

  const sampleProblems = [
    {
      slug: 'two-sum',
      title: 'Two Sum',
      description:
        'Given an array of integers `nums` and an integer `target`, return indices of the two numbers such that they add up to `target`.',
      constraints: '2 <= nums.length <= 10^4\n-10^9 <= nums[i] <= 10^9',
      difficulty: Difficulty.EASY,
      tags: ['arrays', 'hashing'],
      testCases: [
        { input: '4\n2 7 11 15\n9', expectedOutput: '0 1', isHidden: false, orderIndex: 0 },
        { input: '3\n3 2 4\n6', expectedOutput: '1 2', isHidden: false, orderIndex: 1 },
        { input: '2\n3 3\n6', expectedOutput: '0 1', isHidden: true, orderIndex: 2 },
      ],
    },
    {
      slug: 'valid-parentheses',
      title: 'Valid Parentheses',
      description:
        'Given a string `s` containing just the characters `(`, `)`, `{`, `}`, `[` and `]`, determine if the input string is valid.',
      constraints: '1 <= s.length <= 10^4',
      difficulty: Difficulty.EASY,
      tags: ['strings', 'stack-and-queue'],
      testCases: [
        { input: '()[]{}', expectedOutput: 'true', isHidden: false, orderIndex: 0 },
        { input: '(]', expectedOutput: 'false', isHidden: true, orderIndex: 1 },
      ],
    },
    {
      slug: 'binary-search',
      title: 'Binary Search',
      description:
        'Given a sorted array of distinct integers `nums` and a `target` value, return the index if the target is found, otherwise return `-1`.',
      constraints: '1 <= nums.length <= 10^4\nnums is sorted in ascending order.',
      difficulty: Difficulty.MEDIUM,
      tags: ['arrays', 'binary-search', 'searching'],
      testCases: [
        { input: '6\n-1 0 3 5 9 12\n9', expectedOutput: '4', isHidden: false, orderIndex: 0 },
        { input: '6\n-1 0 3 5 9 12\n2', expectedOutput: '-1', isHidden: true, orderIndex: 1 },
      ],
    },
  ];

  for (const item of sampleProblems) {
    const existing = await prisma.problem.findUnique({ where: { slug: item.slug } });
    if (existing) continue;

    const tags = await prisma.tag.findMany({ where: { slug: { in: item.tags } } });

    const created = await prisma.problem.create({
      data: {
        slug: item.slug,
        title: item.title,
        description: item.description,
        constraints: item.constraints,
        difficulty: item.difficulty,
        isPublished: true,
        problemTags: {
          create: tags.map((tag) => ({ tagId: tag.id })),
        },
        testCases: {
          create: item.testCases,
        },
        versions: {
          create: {
            versionNumber: 1,
            title: item.title,
            description: item.description,
            constraints: item.constraints,
          },
        },
      },
      include: { versions: true },
    });

    if (created.versions[0]) {
      await prisma.problem.update({
        where: { id: created.id },
        data: { currentVersionId: created.versions[0].id },
      });
    }
  }

  const achievements = [
    {
      code: 'FIRST_SOLVE',
      title: 'First Blood',
      description: 'Solved your very first coding problem.',
      icon: '🎯',
    },
    {
      code: 'STREAK_5',
      title: '5-Day Streak',
      description: 'Submitted solutions for 5 consecutive days.',
      icon: '🔥',
    },
    {
      code: 'SOLVER_10',
      title: 'Problem Solver',
      description: 'Solved 10 unique problems.',
      icon: '🚀',
    },
    {
      code: 'CONTEST_PARTICIPANT',
      title: 'Arena Competitor',
      description: 'Registered for a live competitive programming contest.',
      icon: '🏆',
    },
  ];

  for (const ach of achievements) {
    await prisma.achievement.upsert({
      where: { code: ach.code },
      update: { title: ach.title, description: ach.description, icon: ach.icon },
      create: ach,
    });
  }

  const seededProblems = await prisma.problem.findMany({
    where: { slug: { in: ['two-sum', 'valid-parentheses', 'binary-search'] } },
    select: { id: true, slug: true },
  });

  if (seededProblems.length > 0) {
    const existingTrack = await prisma.studyTrack.findUnique({ where: { slug: 'dsa-essentials' } });
    if (!existingTrack) {
      await prisma.studyTrack.create({
        data: {
          slug: 'dsa-essentials',
          title: 'DSA Essentials',
          description: 'Core arrays, strings, hashing, and binary search fundamentals.',
          problems: {
            create: seededProblems.map((p, idx) => ({
              problemId: p.id,
              orderIndex: idx,
            })),
          },
        },
      });
    }
  }

  console.log('[seed] Roles, topics, sample problems, achievements, and study tracks seeded');
}

main()
  .catch((err) => {
    console.error('[seed] Failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

import path from 'node:path';
import dotenv from 'dotenv';
import { Difficulty, PrismaClient, RoleName } from '@prisma/client';
import { EASY_PROBLEMS } from './data/easy';
import { HARD_PROBLEMS } from './data/hard';
import { MEDIUM_PROBLEMS } from './data/medium';
import { STUDY_TRACKS } from './data/tracks';
import { normalizeOut, type ProblemSeedDef } from './data/types';

dotenv.config();
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const prisma = new PrismaClient();

const ALL_PROBLEMS: ProblemSeedDef[] = [
  ...EASY_PROBLEMS,
  ...MEDIUM_PROBLEMS,
  ...HARD_PROBLEMS,
];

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

const STARTER_UPGRADED_SLUGS = new Set(['two-sum', 'valid-parentheses', 'binary-search']);

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

async function main() {
  // 1. Seed roles
  await prisma.role.createMany({
    data: Object.values(RoleName).map((name) => ({ name })),
    skipDuplicates: true,
  });

  // 2. Seed topics
  await prisma.tag.createMany({
    data: DEFAULT_TOPICS.map((name) => ({ name, slug: slugify(name) })),
    skipDuplicates: true,
  });

  const allTags = await prisma.tag.findMany({ select: { id: true, slug: true } });
  const tagIdBySlug = new Map(allTags.map((t) => [t.slug, t.id]));

  // 3. Batch-insert missing problems (idempotent)
  const existingProblems = await prisma.problem.findMany({
    where: { slug: { in: ALL_PROBLEMS.map((p) => p.slug) } },
    select: { id: true, slug: true, currentVersionId: true },
  });
  const existingBySlug = new Map(existingProblems.map((p) => [p.slug, p]));

  const missingProblems = ALL_PROBLEMS.filter((p) => !existingBySlug.has(p.slug));
  if (missingProblems.length > 0) {
    await prisma.problem.createMany({
      data: missingProblems.map((p) => ({
        slug: p.slug,
        title: p.title,
        description: p.description,
        constraints: p.constraints,
        difficulty: p.difficulty as Difficulty,
        timeLimitMs: p.timeLimitMs ?? 2000,
        memoryLimitKb: p.memoryLimitKb ?? 262144,
        isPublished: true,
        editorial: p.editorial,
      })),
      skipDuplicates: true,
    });
  }

  // Upgrade the 3 original sample problems with crisp I/O descriptions & editorials (preserving FKs)
  for (const p of ALL_PROBLEMS) {
    if (!STARTER_UPGRADED_SLUGS.has(p.slug) || !existingBySlug.has(p.slug)) continue;
    await prisma.problem.update({
      where: { slug: p.slug },
      data: {
        description: p.description,
        constraints: p.constraints,
        editorial: p.editorial,
        isPublished: true,
      },
    });
  }

  // Fetch all seeded problem IDs
  const problemRows = await prisma.problem.findMany({
    where: { slug: { in: ALL_PROBLEMS.map((p) => p.slug) } },
    select: {
      id: true,
      slug: true,
      currentVersionId: true,
      testCases: { select: { input: true } },
    },
  });
  const problemBySlug = new Map(problemRows.map((p) => [p.slug, p]));

  // 4. Batch-insert problem tags, missing test cases, and initial versions
  const tagRows: { problemId: string; tagId: string }[] = [];
  const testCaseRows: {
    problemId: string;
    input: string;
    expectedOutput: string;
    isHidden: boolean;
    orderIndex: number;
  }[] = [];
  const versionRows: {
    problemId: string;
    versionNumber: number;
    title: string;
    description: string;
    constraints: string;
  }[] = [];

  for (const p of ALL_PROBLEMS) {
    const row = problemBySlug.get(p.slug);
    if (!row) continue;

    for (const tagSlug of p.tags) {
      const tagId = tagIdBySlug.get(tagSlug);
      if (tagId) tagRows.push({ problemId: row.id, tagId });
    }

    const existingInputs = new Set(row.testCases.map((tc) => tc.input.trim()));
    p.testCases.forEach((tc, idx) => {
      if (existingInputs.has(tc.input.trim())) return;
      const computed = normalizeOut(p.solve(tc.input));
      if (tc.expected !== undefined && normalizeOut(tc.expected) !== computed) {
        throw new Error(`Solver mismatch on ${p.slug} test #${idx}: expected ${tc.expected}, got ${computed}`);
      }
      testCaseRows.push({
        problemId: row.id,
        input: tc.input,
        expectedOutput: computed,
        isHidden: tc.isHidden,
        orderIndex: idx,
      });
    });

    if (!row.currentVersionId) {
      versionRows.push({
        problemId: row.id,
        versionNumber: 1,
        title: p.title,
        description: p.description,
        constraints: p.constraints,
      });
    }
  }

  if (tagRows.length > 0) {
    await prisma.problemTag.createMany({ data: tagRows, skipDuplicates: true });
  }

  if (testCaseRows.length > 0) {
    const CHUNK = 200;
    for (let i = 0; i < testCaseRows.length; i += CHUNK) {
      await prisma.testCase.createMany({ data: testCaseRows.slice(i, i + CHUNK) });
    }
  }

  if (versionRows.length > 0) {
    await prisma.problemVersion.createMany({ data: versionRows, skipDuplicates: true });
    const v1Rows = await prisma.problemVersion.findMany({
      where: {
        problemId: { in: versionRows.map((v) => v.problemId) },
        versionNumber: 1,
      },
      select: { id: true, problemId: true },
    });
    const BATCH = 20;
    for (let i = 0; i < v1Rows.length; i += BATCH) {
      await Promise.all(
        v1Rows.slice(i, i + BATCH).map((v) =>
          prisma.problem.update({
            where: { id: v.problemId },
            data: { currentVersionId: v.id },
          }),
        ),
      );
    }
  }

  // 5. Seed achievements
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

  // 6. Seed 5 curated Study Tracks idempotently
  for (const track of STUDY_TRACKS) {
    const saved = await prisma.studyTrack.upsert({
      where: { slug: track.slug },
      update: { title: track.title, description: track.description },
      create: {
        slug: track.slug,
        title: track.title,
        description: track.description,
      },
      select: { id: true },
    });

    await prisma.studyTrackProblem.deleteMany({ where: { trackId: saved.id } });
    const links = track.problemSlugs
      .map((slug, idx) => {
        const p = problemBySlug.get(slug);
        return p ? { trackId: saved.id, problemId: p.id, orderIndex: idx } : null;
      })
      .filter((x): x is { trackId: string; problemId: string; orderIndex: number } => Boolean(x));

    if (links.length > 0) {
      await prisma.studyTrackProblem.createMany({ data: links, skipDuplicates: true });
    }
  }

  console.log(
    `[seed] Complete — ${ALL_PROBLEMS.length} total problems (${missingProblems.length} newly added), ${testCaseRows.length} test cases added, ${STUDY_TRACKS.length} study tracks synced.`,
  );
}

main()
  .catch((err) => {
    console.error('[seed] Failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

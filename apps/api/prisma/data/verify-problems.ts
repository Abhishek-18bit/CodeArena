import { EASY_PROBLEMS } from './easy';
import { HARD_PROBLEMS } from './hard';
import { MEDIUM_PROBLEMS } from './medium';
import { STUDY_TRACKS } from './tracks';
import { normalizeOut, type ProblemSeedDef, type TopicSlug } from './types';

const VALID_TOPICS = new Set<TopicSlug>([
  'arrays',
  'strings',
  'hashing',
  'sorting',
  'searching',
  'linked-lists',
  'trees',
  'graphs',
  'dynamic-programming',
  'greedy',
  'stack-and-queue',
  'binary-search',
]);

export const ALL_PROBLEMS: ProblemSeedDef[] = [
  ...EASY_PROBLEMS,
  ...MEDIUM_PROBLEMS,
  ...HARD_PROBLEMS,
];

function verifyAll(): void {
  const seenSlugs = new Set<string>();
  const seenTitles = new Set<string>();
  const counts = { EASY: 0, MEDIUM: 0, HARD: 0 };
  const failures: string[] = [];
  let totalTests = 0;

  for (const p of ALL_PROBLEMS) {
    if (seenSlugs.has(p.slug)) failures.push(`Duplicate slug: ${p.slug}`);
    seenSlugs.add(p.slug);

    if (seenTitles.has(p.title)) failures.push(`Duplicate title: ${p.title}`);
    seenTitles.add(p.title);

    counts[p.difficulty] += 1;

    if (p.tags.length === 0) failures.push(`No tags on ${p.slug}`);
    for (const tag of p.tags) {
      if (!VALID_TOPICS.has(tag)) failures.push(`Invalid tag "${tag}" on ${p.slug}`);
    }

    const vis = p.testCases.filter((t) => !t.isHidden).length;
    const hid = p.testCases.filter((t) => t.isHidden).length;
    if (vis < 2) failures.push(`${p.slug}: expected >= 2 visible tests, got ${vis}`);
    if (hid < 3) failures.push(`${p.slug}: expected >= 3 hidden tests, got ${hid}`);

    p.testCases.forEach((tc, idx) => {
      totalTests += 1;
      const actual = normalizeOut(p.solve(tc.input));
      if (actual.length === 0) {
        failures.push(`${p.slug} test #${idx}: empty output`);
        return;
      }
      if (tc.expected !== undefined) {
        const exp = normalizeOut(tc.expected);
        if (actual !== exp) {
          failures.push(
            `${p.slug} test #${idx}: expected "${exp.replace(/\n/g, '\\n')}" but solver returned "${actual.replace(/\n/g, '\\n')}"`,
          );
        }
      }
    });
  }

  for (const tr of STUDY_TRACKS) {
    const uniq = new Set(tr.problemSlugs);
    if (uniq.size !== tr.problemSlugs.length) {
      failures.push(`Track ${tr.slug} contains duplicate slugs`);
    }
    for (const slug of tr.problemSlugs) {
      if (!seenSlugs.has(slug)) {
        failures.push(`Track ${tr.slug} references unknown slug: ${slug}`);
      }
    }
  }

  console.log(
    `[verify] Problems: ${ALL_PROBLEMS.length} (Easy=${counts.EASY}, Medium=${counts.MEDIUM}, Hard=${counts.HARD}) | Tests: ${totalTests} | Tracks: ${STUDY_TRACKS.length}`,
  );

  if (failures.length > 0) {
    console.error(`[verify] FAILED (${failures.length} issues):`);
    for (const f of failures) console.error('  -', f);
    process.exit(1);
  }

  console.log('[verify] ALL CHECKS PASSED — 100% solver-verified expected outputs!');
}

verifyAll();

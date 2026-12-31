export type ProblemDifficulty = 'EASY' | 'MEDIUM' | 'HARD';

export type TopicSlug =
  | 'arrays'
  | 'strings'
  | 'hashing'
  | 'sorting'
  | 'searching'
  | 'linked-lists'
  | 'trees'
  | 'graphs'
  | 'dynamic-programming'
  | 'greedy'
  | 'stack-and-queue'
  | 'binary-search';

export interface SeedTestCase {
  input: string;
  /** Optional hand-written expectation checked against solve(input). If omitted, verifier computes it. */
  expected?: string;
  isHidden: boolean;
}

export interface ProblemSeedDef {
  slug: string;
  title: string;
  difficulty: ProblemDifficulty;
  tags: TopicSlug[];
  description: string;
  constraints: string;
  editorial: string;
  timeLimitMs?: number;
  memoryLimitKb?: number;
  testCases: SeedTestCase[];
  /** Pure stdin -> stdout reference solver used strictly by the offline verifier & seeder. */
  solve: (raw: string) => string;
}

export interface StudyTrackSeedDef {
  slug: string;
  title: string;
  description: string;
  problemSlugs: string[];
}

export function tokens(raw: string): string[] {
  return raw.trim() ? raw.trim().split(/\s+/) : [];
}

export function nums(raw: string): number[] {
  return tokens(raw).map(Number);
}

export function lines(raw: string): string[] {
  return raw.trim() ? raw.trim().split(/\r?\n/) : [];
}

export function normalizeOut(out: string): string {
  return out.replace(/\r\n/g, '\n').trim();
}

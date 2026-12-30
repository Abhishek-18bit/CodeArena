import type {
  AiLearningPlanResponse,
  AiRecommendationItem,
  AiTextResponse,
  ComplexityAnalysisResult,
  Difficulty,
  GeneratedTestCase,
} from '@codearena/shared-types';
import { env } from '../../config/environment.js';
import { AppError } from '../../shared/errors.js';
import { analyticsService } from '../analytics/analytics.service.js';
import { aiRepository } from './ai.repository.js';
import type {
  AnalyzeComplexityInput,
  ExplainCodeInput,
  ExplainErrorInput,
  GenerateTestCasesInput,
  HintRequestInput,
} from './ai.schema.js';

export interface AiCompletionClient {
  complete(systemPrompt: string, userPrompt: string): Promise<AiTextResponse>;
}

export class OpenAiCompatibleClient implements AiCompletionClient {
  async complete(systemPrompt: string, userPrompt: string): Promise<AiTextResponse> {
    if (!env.AI_API_KEY) {
      return {
        content: `[AI Offline Fallback] ${userPrompt.slice(0, 180)}`,
        model: 'offline-fallback',
      };
    }

    const response = await fetch(`${env.AI_BASE_URL.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.AI_API_KEY}`,
      },
      body: JSON.stringify({
        model: env.AI_MODEL,
        temperature: 0.3,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      throw new AppError(500, 'INTERNAL_ERROR', 'AI provider request failed');
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      model?: string;
    };

    return {
      content: data.choices?.[0]?.message?.content?.trim() || 'No response generated.',
      model: data.model || env.AI_MODEL,
    };
  }
}

const defaultClient = new OpenAiCompatibleClient();

function staticComplexityHeuristic(sourceCode: string): Omit<ComplexityAnalysisResult, 'model'> {
  const loopMatches = sourceCode.match(/\b(for|while)\s*\(/g) ?? sourceCode.match(/\bfor\s+\w+\s+in\b/g) ?? [];
  const hasSort = /(\.sort\s*\(|std::sort\s*\(|Arrays\.sort\s*\(|sorted\s*\()/i.test(sourceCode);
  const hasBinarySearch = /(mid\s*=|>>\s*1|lower_bound|upper_bound|bisect)/i.test(sourceCode);
  const hasExtraStructure =
    /(unordered_map|HashMap|HashSet|new\s+Map|new\s+Set|vector<|ArrayList|\bdp\b|\bdict\b|\bset\()/i.test(
      sourceCode,
    );

  // Estimate max brace/indent loop nesting
  let maxDepth = 0;
  let currentDepth = 0;
  const lines = sourceCode.split('\n');
  for (const line of lines) {
    if (/\b(for|while)\b/.test(line)) {
      currentDepth += 1;
      maxDepth = Math.max(maxDepth, currentDepth);
    }
    if (line.includes('}') && currentDepth > 0) {
      currentDepth = Math.max(0, currentDepth - 1);
    }
  }
  if (maxDepth === 0 && loopMatches.length > 0) {
    maxDepth = Math.min(loopMatches.length, 2);
  }

  let timeComplexity = 'O(1)';
  if (maxDepth >= 3) timeComplexity = `O(n^${maxDepth})`;
  else if (maxDepth === 2) timeComplexity = 'O(n^2)';
  else if (hasSort) timeComplexity = 'O(n log n)';
  else if (hasBinarySearch) timeComplexity = 'O(log n)';
  else if (maxDepth === 1) timeComplexity = 'O(n)';

  const spaceComplexity = hasExtraStructure ? 'O(n)' : 'O(1)';

  const suggestions: string[] = [];
  if (maxDepth >= 2) {
    suggestions.push(
      'Nested loops detected — consider a HashMap/Set or two-pointer pattern to reduce to O(n) or O(n log n).',
    );
  }
  if (hasSort && maxDepth === 0) {
    suggestions.push(
      'Sorting dominates runtime at O(n log n); check if a frequency map or quickselect can solve in O(n).',
    );
  }
  if (suggestions.length === 0) {
    suggestions.push('Complexity looks lean — verify integer overflow bounds and edge cases like empty input.');
  }

  return {
    timeComplexity,
    spaceComplexity,
    explanation: `Static heuristic analysis found loop nesting depth ${maxDepth}${hasSort ? ', sorting call' : ''}${hasBinarySearch ? ', binary-search midpoint partitioning' : ''}${hasExtraStructure ? ', and auxiliary collection allocation' : ''}.`,
    suggestions,
  };
}

export const aiService = {
  async explainCode(input: ExplainCodeInput, client: AiCompletionClient = defaultClient) {
    const systemPrompt =
      'You are a concise coding tutor. Explain the provided code clearly, covering time/space complexity and potential edge cases.';
    const userPrompt = `Language: ${input.language}\n${input.question ? `Question: ${input.question}\n` : ''}Code:\n${input.sourceCode}`;
    return client.complete(systemPrompt, userPrompt);
  },

  async explainError(input: ExplainErrorInput, client: AiCompletionClient = defaultClient) {
    const systemPrompt =
      'You are a debugging assistant. Explain the root cause of the compiler/runtime error and suggest how to fix it without rewriting the entire program.';
    const userPrompt = `Language: ${input.language}\nError:\n${input.errorOutput}\nCode:\n${input.sourceCode}`;
    return client.complete(systemPrompt, userPrompt);
  },

  async hint(input: HintRequestInput, client: AiCompletionClient = defaultClient) {
    const problem = await aiRepository.findProblemForHint(input.problemId);
    if (!problem) {
      throw new AppError(404, 'NOT_FOUND', 'Problem not found');
    }

    const tier = input.tier ?? 1;
    const topics = problem.problemTags.map((pt) => pt.tag.name).join(', ') || 'General Algorithms';

    if (!env.AI_API_KEY && client === defaultClient) {
      const tierMessages: Record<number, string> = {
        1: `Hint 1 (Intuition): Break "${problem.title}" (${problem.difficulty}) down by identifying what needs to be tracked as you scan the input once. Related topics: ${topics}.`,
        2: `Hint 2 (Data Structure / Pattern): Consider applying ${topics} invariants—for example caching seen elements in a hash map/set or sorting bounds to avoid redundant inner passes.`,
        3: `Hint 3 (Complexity & Edge Cases): Aim for O(n) or O(n log n) time. Double-check constraints (${problem.constraints || 'boundary sizes'}), empty inputs, duplicates, and negative numbers.`,
      };
      return {
        content: tierMessages[tier] ?? tierMessages[1]!,
        model: 'guided-offline',
      };
    }

    const tierFocus =
      tier === 1
        ? 'Tier 1: Give ONLY a gentle high-level intuition / observation.'
        : tier === 2
          ? 'Tier 2: Suggest the most suitable data structure or algorithmic pattern without giving code.'
          : 'Tier 3: Specify the target time/space Big-O complexity and critical boundary edge cases.';

    const systemPrompt = `You are a competitive programming mentor. ${tierFocus} NEVER output full solution code.`;
    const userPrompt = `Problem: ${problem.title} (${problem.difficulty})\nTopics: ${topics}\nStatement: ${problem.description}\n${
      input.sourceCode ? `User current code (${input.language}):\n${input.sourceCode}` : ''
    }`;

    return client.complete(systemPrompt, userPrompt);
  },

  async generateTestCases(
    input: GenerateTestCasesInput,
    client: AiCompletionClient = defaultClient,
  ): Promise<GeneratedTestCase[]> {
    const problem = await aiRepository.findProblemWithSampleCases(input.problemId);
    if (!problem) {
      throw new AppError(404, 'NOT_FOUND', 'Problem not found');
    }

    const count = input.count ?? 4;
    if (env.AI_API_KEY || client !== defaultClient) {
      const systemPrompt = `Generate ${count} tricky edge/stress stdin test inputs for the coding problem. Return JSON array ONLY with keys: label, stdin, reason.`;
      const userPrompt = `Problem: ${problem.title}\nConstraints: ${problem.constraints}\nSample: ${problem.testCases[0]?.input ?? ''}\nStatement: ${problem.description}`;
      const res = await client.complete(systemPrompt, userPrompt);
      try {
        const cleaned = res.content.replace(/```json|```/g, '').trim();
        const parsed = JSON.parse(cleaned) as GeneratedTestCase[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.slice(0, count);
        }
      } catch {
        // Fall through to deterministic corner cases based on sample format
      }
    }

    const sampleInput = (problem.testCases[0]?.input ?? '5\n1 2 3 4 5\n3').trim();
    const lines = sampleInput.split('\n');
    const isArrayStyle = lines.length >= 2 && /^\d+$/.test(lines[0]!.trim());

    const defaults: GeneratedTestCase[] = isArrayStyle
      ? [
          {
            label: 'Single Element Edge Case',
            stdin: lines.length >= 3 ? '1\n42\n42' : '1\n42',
            reason: 'Verifies n = 1 base loop boundaries and missing pair handling.',
          },
          {
            label: 'All Duplicates & Negatives',
            stdin: lines.length >= 3 ? '4\n-5 -5 -5 -5\n-10' : '4\n-5 -5 -5 -5',
            reason: 'Catches bugs where duplicate indices or negative values break comparison logic.',
          },
          {
            label: 'Reverse Sorted Boundary',
            stdin: lines.length >= 3 ? '5\n100 50 10 0 -10\n-10' : '5\n100 50 10 0 -10',
            reason: 'Checks descending arrays and target at final index.',
          },
          {
            label: 'Not Found / Zero Case',
            stdin: lines.length >= 3 ? '3\n0 0 0\n999999' : '3\n0 0 0',
            reason: 'Ensures missing-target (-1 / false) path does not hang or return garbage.',
          },
        ]
      : [
          {
            label: 'Minimal Input',
            stdin: lines[0] ?? '0',
            reason: 'Tests smallest valid input.',
          },
          {
            label: 'Zero / Negative Values',
            stdin: '0 -1 -1000',
            reason: 'Checks signed arithmetic and zero edge cases.',
          },
          {
            label: 'Repeated Identical Values',
            stdin: '7 7 7 7 7',
            reason: 'Exposes strict inequality (< vs <=) bugs.',
          },
          {
            label: 'Large Magnitude Stress Input',
            stdin: '1000000000',
            reason: 'Tests 32-bit vs 64-bit integer overflow safety.',
          },
        ];

    return defaults.slice(0, count);
  },

  async recommendations(userId: string): Promise<AiRecommendationItem[]> {
    const topics = await analyticsService.getTopics(userId);
    const weakTopics = topics
      .filter((t) => t.acceptanceRate < 60 || t.solvedCount < 3)
      .slice(0, 3);
    const weakSlugs = weakTopics.map((t) => t.slug);

    const problems = await aiRepository.findUnsolvedProblemsByTopics(userId, weakSlugs, 5);
    return problems.map((p) => ({
      problemId: p.id,
      slug: p.slug,
      title: p.title,
      difficulty: p.difficulty as Difficulty,
      reason:
        weakSlugs.length > 0
          ? `Targets weak topic(s): ${p.problemTags.map((pt) => pt.tag.name).join(', ')}`
          : 'Recommended next unsolved problem',
    }));
  },

  async learningPlan(userId: string): Promise<AiLearningPlanResponse> {
    const [dashboard, topics] = await Promise.all([
      analyticsService.getDashboard(userId),
      analyticsService.getTopics(userId),
    ]);

    const weakTopics = topics
      .filter((t) => t.acceptanceRate < 60 || t.solvedCount < 3)
      .slice(0, 4)
      .map((t) => t.name);

    return {
      summary: `Solved ${dashboard.totalSolved} problems with ${dashboard.acceptanceRate}% acceptance rate and a ${dashboard.currentStreak}-day streak.`,
      weakTopics,
      recommendedNextSteps:
        weakTopics.length > 0
          ? weakTopics.map((topic) => `Solve 2–3 Easy/Medium ${topic} problems focusing on edge cases.`)
          : ['Attempt Medium/Hard problems and participate in the next live contest.'],
    };
  },

  async analyzeComplexity(
    input: AnalyzeComplexityInput,
    client: AiCompletionClient = defaultClient,
  ): Promise<ComplexityAnalysisResult> {
    if (!env.AI_API_KEY && client === defaultClient) {
      return {
        ...staticComplexityHeuristic(input.sourceCode),
        model: 'static-heuristic',
      };
    }

    const systemPrompt =
      'Analyze the time and space complexity of this solution. Return concise JSON ONLY with keys: timeComplexity (e.g. "O(n log n)"), spaceComplexity (e.g. "O(n)"), explanation (string), suggestions (array of 1-3 short strings).';
    const userPrompt = `Language: ${input.language}\nCode:\n${input.sourceCode}`;
    const res = await client.complete(systemPrompt, userPrompt);

    try {
      const cleaned = res.content.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(cleaned) as Partial<ComplexityAnalysisResult>;
      if (parsed.timeComplexity && parsed.spaceComplexity) {
        return {
          timeComplexity: parsed.timeComplexity,
          spaceComplexity: parsed.spaceComplexity,
          explanation: parsed.explanation ?? res.content,
          suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : [],
          model: res.model,
        };
      }
    } catch {
      // Fall back to static parsing + raw AI explanation
    }

    const fallback = staticComplexityHeuristic(input.sourceCode);
    return {
      ...fallback,
      explanation: res.content,
      model: res.model,
    };
  },
};

import { ApiClientError } from '@codearena/api-client';
import {
  type ComplexityAnalysisResult,
  Difficulty,
  ExecutionMode,
  type GeneratedTestCase,
  Language,
  type SubmissionBenchmarkData,
  Verdict,
} from '@codearena/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { EditorWorkspace } from '../../src/components/editor/EditorWorkspace';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Card } from '../../src/components/ui/Card';
import { MarkdownText } from '../../src/components/ui/MarkdownText';
import { Screen } from '../../src/components/ui/Screen';
import { apiClient } from '../../src/lib/api';
import { getSocket } from '../../src/lib/socket';
import { colors, radius, spacing } from '../../src/theme/tokens';

type LeftTab = 'description' | 'editorial' | 'submissions' | 'discussions';

async function pollSubmissionResult(submissionId: string) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const detail = await apiClient.submissions.getById(submissionId);
    if (detail.data.verdict !== Verdict.PENDING) {
      const results = await apiClient.submissions.getResults(submissionId);
      return { detail: detail.data, results: results.data };
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return null;
}

export default function ProblemEditorScreen() {
  const { problemId, assessmentId } = useLocalSearchParams<{
    problemId: string;
    assessmentId?: string;
  }>();
  const { width } = useWindowDimensions();
  const isWide = width >= 960;
  const queryClient = useQueryClient();

  const [leftTab, setLeftTab] = useState<LeftTab>('description');
  const [splitRatio, setSplitRatio] = useState<number>(0.45);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const splitContainerRef = useRef<View | null>(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [outputText, setOutputText] = useState<string | null>(null);
  const [actualStdout, setActualStdout] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [hintsByTier, setHintsByTier] = useState<Record<number, string>>({});
  const [hintTier, setHintTier] = useState(0);
  const [isLoadingHint, setIsLoadingHint] = useState(false);
  const [generatedCases, setGeneratedCases] = useState<GeneratedTestCase[]>([]);
  const [isGeneratingCases, setIsGeneratingCases] = useState(false);
  const [benchmark, setBenchmark] = useState<SubmissionBenchmarkData | null>(null);
  const [complexityResult, setComplexityResult] = useState<ComplexityAnalysisResult | null>(null);
  const [isAnalyzingComplexity, setIsAnalyzingComplexity] = useState(false);
  const [externalCustomStdin, setExternalCustomStdin] = useState<{
    stdin: string;
    nonce: number;
  } | null>(null);
  const liveEditorRef = useRef<{ language: Language; sourceCode: string }>({
    language: Language.CPP,
    sourceCode: '',
  });
  const [externalCode, setExternalCode] = useState<{
    language: Language;
    code: string;
    nonce: number;
  } | null>(null);

  const [discussionTitle, setDiscussionTitle] = useState('');
  const [discussionContent, setDiscussionContent] = useState('');
  const activeSubmissionIdRef = useRef<string | null>(null);

  const { data: problemRes, isLoading } = useQuery({
    queryKey: ['problem', problemId],
    queryFn: () => apiClient.problems.getById(problemId),
    enabled: Boolean(problemId),
  });

  const { data: submissionsRes } = useQuery({
    queryKey: ['problem-submissions', problemId],
    queryFn: () => apiClient.submissions.list({ problemId, limit: 15 }),
    enabled: Boolean(problemId),
  });

  const { data: discussionsRes } = useQuery({
    queryKey: ['problem-discussions', problemId],
    queryFn: () => apiClient.discussions.list(problemId),
    enabled: Boolean(problemId),
  });

  const {
    data: editorialRes,
    error: editorialError,
    isLoading: isEditorialLoading,
  } = useQuery({
    queryKey: ['problem-editorial', problemId],
    queryFn: () => apiClient.problems.getEditorial(problemId),
    enabled: Boolean(problemId) && leftTab === 'editorial',
    retry: false,
  });

  const postDiscussionMutation = useMutation({
    mutationFn: () =>
      apiClient.discussions.create(problemId, {
        title: discussionTitle.trim(),
        content: discussionContent.trim(),
      }),
    onSuccess: () => {
      setDiscussionTitle('');
      setDiscussionContent('');
      void queryClient.invalidateQueries({ queryKey: ['problem-discussions', problemId] });
    },
  });

  const upvoteMutation = useMutation({
    mutationFn: (discussionId: string) => apiClient.discussions.upvote(discussionId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['problem-discussions', problemId] });
    },
  });

  const problem = problemRes?.data;
  const submissions = submissionsRes?.data.items ?? [];
  const discussions = discussionsRes?.data ?? [];
  const firstSampleInput = problem?.sampleTestCases[0]?.input ?? '';

  async function renderCompletedSubmission(submissionId: string) {
    const [detailRes, resultsRes] = await Promise.all([
      apiClient.submissions.getById(submissionId),
      apiClient.submissions.getResults(submissionId),
    ]);
    const detail = detailRes.data;
    const results = resultsRes.data;

    void queryClient.invalidateQueries({ queryKey: ['problem-submissions', problemId] });

    if (detail.compileOutput) {
      setErrorText(detail.compileOutput);
      setOutputText(`Verdict: ${detail.verdict}`);
      setActualStdout(null);
      return;
    }

    const firstStdout = results.find((r) => r.stdout !== null)?.stdout ?? null;
    const firstStderr = results.find((r) => r.stderr)?.stderr ?? null;
    setActualStdout(firstStdout);

    setOutputText(
      `Verdict: ${detail.verdict}` +
        (detail.executionTimeMs !== null ? ` | ${detail.executionTimeMs} ms` : '') +
        (detail.memoryKb !== null ? ` | ${detail.memoryKb} KB` : '') +
        (firstStdout ? `\n\nStdout:\n${firstStdout}` : ''),
    );
    if (firstStderr) {
      setErrorText(firstStderr);
    }
    if (detail.verdict === Verdict.ACCEPTED && detail.mode === ExecutionMode.SUBMIT) {
      const bm = await apiClient.submissions.benchmarks(submissionId).catch(() => null);
      if (bm) setBenchmark(bm.data);
    }
  }

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleStatus = (payload: { submissionId: string; status: string }) => {
      if (payload.submissionId === activeSubmissionIdRef.current) {
        setOutputText(`Status: ${payload.status}...`);
      }
    };

    const handleCompleted = (payload: { submissionId: string }) => {
      if (payload.submissionId !== activeSubmissionIdRef.current) return;
      activeSubmissionIdRef.current = null;
      void renderCompletedSubmission(payload.submissionId).finally(() => {
        setIsExecuting(false);
      });
    };

    socket.on('submission:status', handleStatus);
    socket.on('submission:completed', handleCompleted);

    return () => {
      socket.off('submission:status', handleStatus);
      socket.off('submission:completed', handleCompleted);
    };
  }, []);

  async function executeAndListen(runner: () => Promise<{ data: { submissionId: string } }>) {
    setIsExecuting(true);
    setOutputText('Queued (PENDING)...');
    setActualStdout(null);
    setErrorText(null);
    setBenchmark(null);

    try {
      const queued = await runner();
      const submissionId = queued.data.submissionId;
      activeSubmissionIdRef.current = submissionId;

      const socket = getSocket();
      if (socket?.connected) {
        socket.emit('subscribe:submission', submissionId);
        // Safety fallback: if socket event is missed or worker restarts, poll after 4s
        setTimeout(() => {
          if (activeSubmissionIdRef.current !== submissionId) return;
          void pollSubmissionResult(submissionId).then(async (completed) => {
            if (activeSubmissionIdRef.current !== submissionId) return;
            activeSubmissionIdRef.current = null;
            if (!completed) {
              setOutputText('Execution is still pending. Check Submissions tab shortly.');
            } else {
              await renderCompletedSubmission(submissionId);
            }
            setIsExecuting(false);
          });
        }, 4000);
        return;
      }

      const completed = await pollSubmissionResult(submissionId);
      activeSubmissionIdRef.current = null;
      if (!completed) {
        setOutputText('Execution is still pending. Check Submissions tab shortly.');
      } else {
        await renderCompletedSubmission(submissionId);
      }
      setIsExecuting(false);
    } catch (err) {
      activeSubmissionIdRef.current = null;
      setOutputText(null);
      setErrorText(err instanceof ApiClientError ? err.message : 'Execution request failed');
      setIsExecuting(false);
    }
  }

  async function handleRunCode(payload: { language: Language; sourceCode: string; stdin: string }) {
    if (!problem) return;
    await executeAndListen(() =>
      apiClient.submissions.run({
        problemId: problem.id,
        language: payload.language,
        sourceCode: payload.sourceCode,
        stdin: payload.stdin,
      }),
    );
  }

  async function handleSubmitCode(payload: { language: Language; sourceCode: string }) {
    if (!problem) return;
    await executeAndListen(() =>
      apiClient.submissions.submit({
        problemId: problem.id,
        language: payload.language,
        sourceCode: payload.sourceCode,
      }),
    );
  }

  async function handleRequestHint(nextTier?: number) {
    if (!problem) return;
    const tier = nextTier ?? Math.min(3, Math.max(1, hintTier + 1));
    setIsLoadingHint(true);
    try {
      const res = await apiClient.ai.hint({
        problemId: problem.id,
        language: liveEditorRef.current.language,
        sourceCode: liveEditorRef.current.sourceCode || undefined,
        tier,
      });
      setHintsByTier((prev) => ({ ...prev, [tier]: res.data.content }));
      setHintTier(Math.max(hintTier, tier));
    } catch (err) {
      setHintsByTier((prev) => ({
        ...prev,
        [tier]: err instanceof ApiClientError ? err.message : 'Unable to fetch AI hint',
      }));
    } finally {
      setIsLoadingHint(false);
    }
  }

  async function handleGenerateTestCases() {
    if (!problem) return;
    setIsGeneratingCases(true);
    try {
      const res = await apiClient.ai.generateTestCases({ problemId: problem.id, count: 4 });
      setGeneratedCases(res.data);
    } catch (err) {
      setErrorText(err instanceof ApiClientError ? err.message : 'Unable to generate test cases');
    } finally {
      setIsGeneratingCases(false);
    }
  }

  async function handleAnalyzeComplexity() {
    if (!problem || !liveEditorRef.current.sourceCode.trim()) return;
    setIsAnalyzingComplexity(true);
    try {
      const res = await apiClient.ai.analyzeComplexity({
        problemId: problem.id,
        language: liveEditorRef.current.language,
        sourceCode: liveEditorRef.current.sourceCode,
      });
      setComplexityResult(res.data);
    } catch (err) {
      setErrorText(err instanceof ApiClientError ? err.message : 'Unable to analyze complexity');
    } finally {
      setIsAnalyzingComplexity(false);
    }
  }

  async function loadSubmissionIntoEditor(submissionId: string) {
    const detail = await apiClient.submissions.getById(submissionId);
    setExternalCode({
      language: detail.data.language,
      code: detail.data.sourceCode,
      nonce: Date.now(),
    });
    if (detail.data.verdict === Verdict.ACCEPTED && detail.data.mode === ExecutionMode.SUBMIT) {
      const bm = await apiClient.submissions.benchmarks(submissionId).catch(() => null);
      if (bm) setBenchmark(bm.data);
    }
  }

  const leftPane = problem ? (
    <View style={styles.paneContent}>
      <View style={styles.tabRow}>
        {(['description', 'editorial', 'submissions', 'discussions'] as LeftTab[]).map((tab) => (
          <Pressable
            key={tab}
            onPress={() => setLeftTab(tab)}
            style={[styles.tabPill, leftTab === tab && styles.tabPillActive]}
          >
            <Text style={[styles.tabText, leftTab === tab && styles.tabTextActive]}>
              {tab === 'description'
                ? 'Description'
                : tab === 'editorial'
                  ? 'Editorial'
                  : tab === 'submissions'
                    ? `Submissions (${submissions.length})`
                    : `Discuss (${discussions.length})`}
            </Text>
          </Pressable>
        ))}
      </View>

      {leftTab === 'editorial' ? (
        <View style={styles.tabBody}>
          {isEditorialLoading ? <ActivityIndicator color={colors.primary} /> : null}
          {editorialError ? (
            <Card>
              <Text style={styles.muted}>
                {editorialError instanceof ApiClientError
                  ? editorialError.message
                  : 'Solve this problem first to unlock the editorial.'}
              </Text>
            </Card>
          ) : editorialRes?.data.editorial ? (
            <Card>
              <MarkdownText content={editorialRes.data.editorial} />
            </Card>
          ) : null}
        </View>
      ) : null}

      {leftTab === 'description' ? (
        <View style={styles.tabBody}>
          <Text style={styles.title}>{problem.title}</Text>
          <View style={styles.badges}>
            <Badge
              label={problem.difficulty}
              tone={problem.difficulty === Difficulty.EASY ? 'success' : 'warning'}
            />
            {problem.tags.map((tag) => (
              <Badge key={tag.id} label={tag.name} />
            ))}
          </View>
          <Card>
            <MarkdownText content={problem.description} />
          </Card>
          {problem.constraints ? (
            <Card>
              <Text style={styles.sectionTitle}>Constraints</Text>
              <Text style={styles.mono}>{problem.constraints}</Text>
            </Card>
          ) : null}
          {problem.sqlSetupSql ? (
            <Card>
              <Text style={styles.sectionTitle}>SQLite Table Schema & Seed Data</Text>
              <Text style={styles.mono}>{problem.sqlSetupSql}</Text>
            </Card>
          ) : null}
        </View>
      ) : null}

      {leftTab === 'submissions' ? (
        <View style={styles.tabBody}>
          {submissions.length === 0 ? (
            <Card>
              <Text style={styles.muted}>No submissions yet for this problem.</Text>
            </Card>
          ) : (
            submissions.map((sub) => (
              <Pressable key={sub.id} onPress={() => void loadSubmissionIntoEditor(sub.id)}>
                <Card>
                  <View style={styles.rowBetween}>
                    <Badge
                      label={sub.verdict}
                      tone={sub.verdict === Verdict.ACCEPTED ? 'success' : 'warning'}
                    />
                    <Text style={styles.muted}>{sub.language.toUpperCase()}</Text>
                  </View>
                  <Text style={styles.muted}>
                    {sub.executionTimeMs !== null ? `${sub.executionTimeMs} ms` : '—'} ·{' '}
                    {new Date(sub.createdAt).toLocaleString()} (tap to load code)
                  </Text>
                </Card>
              </Pressable>
            ))
          )}
        </View>
      ) : null}

      {leftTab === 'discussions' ? (
        <View style={styles.tabBody}>
          <Card>
            <Text style={styles.sectionTitle}>Share Approach or Question</Text>
            <TextInput
              value={discussionTitle}
              onChangeText={setDiscussionTitle}
              placeholder="Title (e.g., O(n) HashMap solution)"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />
            <TextInput
              multiline
              value={discussionContent}
              onChangeText={setDiscussionContent}
              placeholder="Explain your approach..."
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { minHeight: 80 }]}
            />
            <Button
              label="Post Discussion"
              onPress={() => postDiscussionMutation.mutate()}
              loading={postDiscussionMutation.isPending}
              disabled={!discussionTitle.trim() || discussionContent.trim().length < 10}
            />
          </Card>

          {discussions.map((item) => (
            <Card key={item.id}>
              <View style={styles.rowBetween}>
                <Text style={styles.sectionTitle}>{item.title}</Text>
                <Pressable onPress={() => upvoteMutation.mutate(item.id)}>
                  <Text style={styles.upvote}>
                    {item.hasUpvoted ? '▲' : '△'} {item.upvotes}
                  </Text>
                </Pressable>
              </View>
              <Text style={styles.muted}>by {item.authorName}</Text>
              <MarkdownText content={item.content} />
            </Card>
          ))}
        </View>
      ) : null}
    </View>
  ) : null;

  const rightPane = problem ? (
    <View style={styles.paneContent}>
      <EditorWorkspace
        problemId={problem.id}
        assessmentId={assessmentId}
        sampleTestCases={problem.sampleTestCases}
        initialStdin={firstSampleInput}
        externalCode={externalCode}
        externalCustomStdin={externalCustomStdin}
        onRunCode={handleRunCode}
        onSubmitCode={handleSubmitCode}
        onEditorChange={(state) => {
          liveEditorRef.current = state;
        }}
        outputText={outputText}
        actualStdout={actualStdout}
        errorText={errorText}
        isExecuting={isExecuting}
      />

      {benchmark ? (
        <Card>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>
              Performance Percentile ({benchmark.language.toUpperCase()})
            </Text>
            <Badge label={`Sample: ${benchmark.sampleCount} AC`} tone="primary" />
          </View>
          <View style={styles.aiButtonRow}>
            <View style={styles.perfBox}>
              <Text style={styles.perfValue}>Beats {benchmark.runtimePercentile}%</Text>
              <Text style={styles.muted}>
                Runtime: {benchmark.executionTimeMs} ms (Fastest {benchmark.fastestMs} ms)
              </Text>
            </View>
            <View style={styles.perfBox}>
              <Text style={styles.perfValue}>Beats {benchmark.memoryPercentile}%</Text>
              <Text style={styles.muted}>Memory: {benchmark.memoryKb} KB</Text>
            </View>
          </View>
          <View style={styles.histRow}>
            {benchmark.histogram.map((bucket) => {
              const maxBucket = Math.max(1, ...benchmark.histogram.map((b) => b.count));
              const barPct = Math.max(12, Math.round((bucket.count / maxBucket) * 100));
              return (
                <View key={bucket.rangeLabel} style={styles.histCol}>
                  <View style={styles.histBarTrack}>
                    <View
                      style={[
                        styles.histBar,
                        {
                          height: `${barPct}%`,
                          backgroundColor: bucket.isUserBucket ? colors.success : colors.primary,
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.histLabel} numberOfLines={1}>
                    {bucket.rangeLabel}
                  </Text>
                </View>
              );
            })}
          </View>
        </Card>
      ) : null}

      <View style={styles.aiButtonRow}>
        <View style={{ flex: 1 }}>
          <Button
            label={hintTier < 3 ? `Guided Hint (${hintTier}/3)` : 'Refresh Hint 3'}
            variant="secondary"
            onPress={() => void handleRequestHint()}
            loading={isLoadingHint}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            label="Edge Cases"
            variant="secondary"
            onPress={() => void handleGenerateTestCases()}
            loading={isGeneratingCases}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            label="Analyze Big-O"
            variant="secondary"
            onPress={handleAnalyzeComplexity}
            loading={isAnalyzingComplexity}
          />
        </View>
      </View>

      {generatedCases.length > 0 ? (
        <Card>
          <Text style={styles.sectionTitle}>Generated Corner & Stress Cases</Text>
          {generatedCases.map((tc, i) => (
            <View key={i} style={styles.edgeCaseRow}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.tipText}>{tc.label}</Text>
                <Text style={styles.muted}>{tc.reason}</Text>
                <Text style={styles.mono}>{tc.stdin}</Text>
              </View>
              <Pressable
                onPress={() => setExternalCustomStdin({ stdin: tc.stdin, nonce: Date.now() })}
                style={styles.loadCaseBtn}
              >
                <Text style={styles.loadCaseText}>Load Input →</Text>
              </Pressable>
            </View>
          ))}
        </Card>
      ) : null}

      {complexityResult ? (
        <Card>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Big-O Complexity Analysis</Text>
            <View style={styles.badges}>
              <Badge label={`Time: ${complexityResult.timeComplexity}`} tone="primary" />
              <Badge label={`Space: ${complexityResult.spaceComplexity}`} tone="success" />
            </View>
          </View>
          <Text style={styles.muted}>{complexityResult.explanation}</Text>
          {complexityResult.suggestions.map((tip, i) => (
            <Text key={i} style={styles.tipText}>
              • {tip}
            </Text>
          ))}
        </Card>
      ) : null}

      {Object.keys(hintsByTier).length > 0 ? (
        <Card>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Progressive Guided Hints</Text>
            {hintTier < 3 ? (
              <Pressable onPress={() => void handleRequestHint(hintTier + 1)}>
                <Text style={styles.loadCaseText}>Reveal Hint {hintTier + 1} →</Text>
              </Pressable>
            ) : null}
          </View>
          {[1, 2, 3].map((tier) =>
            hintsByTier[tier] ? (
              <View key={tier} style={styles.hintTierCard}>
                <Badge label={`Tier ${tier}`} tone="primary" />
                <MarkdownText content={hintsByTier[tier]!} />
              </View>
            ) : null,
          )}
        </Card>
      ) : null}
    </View>
  ) : null;

  useEffect(() => {
    if (!isDraggingSplit || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onMove = (e: MouseEvent) => {
      const ratio = Math.min(0.7, Math.max(0.28, e.clientX / window.innerWidth));
      setSplitRatio(ratio);
    };
    const onUp = () => setIsDraggingSplit(false);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [isDraggingSplit]);

  return (
    <Screen scroll={!isWide}>
      <Stack.Screen
        options={{ headerShown: true, title: problem ? problem.title : 'CodeArena IDE' }}
      />

      {isLoading ? <ActivityIndicator color={colors.primary} /> : null}

      {problem ? (
        isWide ? (
          <View ref={splitContainerRef} style={styles.splitContainer}>
            <ScrollView
              style={{ flex: splitRatio }}
              contentContainerStyle={styles.splitScroll}
            >
              {leftPane}
            </ScrollView>
            {Platform.OS === 'web' ? (
              <View
                // @ts-expect-error web mouse event prop supported by react-native-web
                onMouseDown={() => setIsDraggingSplit(true)}
                style={styles.splitDivider}
              />
            ) : null}
            <ScrollView
              style={{ flex: 1 - splitRatio }}
              contentContainerStyle={styles.splitScroll}
            >
              {rightPane}
            </ScrollView>
          </View>
        ) : (
          <View style={styles.mobileStack}>
            {leftPane}
            {rightPane}
          </View>
        )
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  splitContainer: {
    flex: 1,
    flexDirection: 'row',
    gap: spacing.xs,
  },
  splitDivider: {
    width: 6,
    backgroundColor: colors.border,
    borderRadius: 4,
    // @ts-expect-error web cursor style
    cursor: 'col-resize',
  },
  splitScroll: {
    paddingBottom: spacing.xl,
  },
  mobileStack: {
    gap: spacing.lg,
  },
  paneContent: {
    gap: spacing.md,
  },
  tabRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  tabPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  tabText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#0A0A0B',
    fontWeight: '700',
  },
  tabBody: {
    gap: spacing.md,
  },
  title: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '700',
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  mono: {
    color: colors.text,
    fontFamily: 'monospace',
    fontSize: 13,
  },
  muted: {
    color: colors.textMuted,
    fontSize: 13,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  upvote: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  aiButtonRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  tipText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  perfBox: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 2,
  },
  perfValue: {
    color: colors.success,
    fontSize: 17,
    fontWeight: '800',
  },
  histRow: {
    flexDirection: 'row',
    gap: 6,
    height: 76,
    alignItems: 'flex-end',
  },
  histCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  histBarTrack: {
    width: '100%',
    height: 54,
    justifyContent: 'flex-end',
    backgroundColor: colors.surfaceAlt,
    borderRadius: 4,
    overflow: 'hidden',
  },
  histBar: {
    width: '100%',
    borderRadius: 4,
  },
  histLabel: {
    color: colors.textMuted,
    fontSize: 9,
    fontFamily: 'monospace',
  },
  edgeCaseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  loadCaseBtn: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  loadCaseText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  hintTierCard: {
    gap: 4,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.sm,
    color: colors.text,
    fontSize: 14,
  },
});

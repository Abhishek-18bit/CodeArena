import { ApiClientError } from '@codearena/api-client';
import {
  type ComplexityAnalysisResult,
  Difficulty,
  ExecutionMode,
  type GeneratedTestCase,
  Language,
  type SubmissionBenchmarkData,
  type SubmissionTestResult,
  Verdict,
} from '@codearena/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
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
import {
  EditorWorkspace,
  type VerdictSummary,
} from '../../src/components/editor/EditorWorkspace';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Card } from '../../src/components/ui/Card';
import { Icon } from '../../src/components/ui/Icons';
import { MarkdownText } from '../../src/components/ui/MarkdownText';
import { SUPPORTED_LANGUAGES } from '../../src/constants/editor';
import { apiClient } from '../../src/lib/api';
import { getSocket } from '../../src/lib/socket';
import { colors, radius, spacing } from '../../src/theme/tokens';

type LeftTab = 'description' | 'editorial' | 'submissions' | 'discussions' | 'hints';

function isHovered(state: unknown): boolean {
  return Boolean((state as { hovered?: boolean }).hovered);
}

function formatTimer(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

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
  const router = useRouter();
  const { problemId, assessmentId } = useLocalSearchParams<{
    problemId: string;
    assessmentId?: string;
  }>();
  const { width } = useWindowDimensions();
  const isWide = width >= 960;
  const queryClient = useQueryClient();

  const [leftTab, setLeftTab] = useState<LeftTab>('description');
  const [splitRatio, setSplitRatio] = useState<number>(0.44);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const splitContainerRef = useRef<View | null>(null);

  const [language, setLanguage] = useState<Language>(Language.CPP);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerPaused, setTimerPaused] = useState(false);
  const [isPageFullscreen, setIsPageFullscreen] = useState(false);

  const [isExecuting, setIsExecuting] = useState(false);
  const [sampleResults, setSampleResults] = useState<SubmissionTestResult[]>([]);
  const [verdictSummary, setVerdictSummary] = useState<VerdictSummary | null>(null);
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

  useEffect(() => {
    if (timerPaused) return;
    const id = setInterval(() => setElapsedSeconds((prev) => prev + 1), 1000);
    return () => clearInterval(id);
  }, [timerPaused]);

  const { data: problemRes, isLoading } = useQuery({
    queryKey: ['problem', problemId],
    queryFn: () => apiClient.problems.getById(problemId),
    enabled: Boolean(problemId),
  });

  const { data: submissionsRes } = useQuery({
    queryKey: ['problem-submissions', problemId],
    queryFn: () => apiClient.submissions.list({ problemId, limit: 20 }),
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
  const hasSolved = submissions.some((s) => s.verdict === Verdict.ACCEPTED);

  async function renderCompletedSubmission(submissionId: string) {
    const [detailRes, resultsRes] = await Promise.all([
      apiClient.submissions.getById(submissionId),
      apiClient.submissions.getResults(submissionId),
    ]);
    const detail = detailRes.data;
    const results = resultsRes.data;

    void queryClient.invalidateQueries({ queryKey: ['problem-submissions', problemId] });

    // Strictly keep only non-hidden sample results for display
    setSampleResults(results.filter((r) => !r.isHidden));
    setVerdictSummary({
      verdict: detail.verdict,
      runtimeMs: detail.executionTimeMs,
      memoryKb: detail.memoryKb,
    });

    if (detail.compileOutput) {
      setErrorText(detail.compileOutput);
      setOutputText(`Verdict: ${detail.verdict}`);
      setActualStdout(null);
      return;
    }

    const firstStdout = results.find((r) => !r.isHidden && r.stdout !== null)?.stdout ?? null;
    const firstStderr = results.find((r) => !r.isHidden && r.stderr)?.stderr ?? null;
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
    setSampleResults([]);
    setVerdictSummary(null);

    try {
      const queued = await runner();
      const submissionId = queued.data.submissionId;
      activeSubmissionIdRef.current = submissionId;

      const socket = getSocket();
      if (socket?.connected) {
        socket.emit('subscribe:submission', submissionId);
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
    setLanguage(detail.data.language);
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

  function handleBack() {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.navigate('/problems' as never);
  }

  function handleToggleFullscreen() {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.().catch(() => {});
        setIsPageFullscreen(true);
      } else {
        void document.exitFullscreen?.().catch(() => {});
        setIsPageFullscreen(false);
      }
    } else {
      setIsPageFullscreen((p) => !p);
    }
  }

  useEffect(() => {
    if (!isDraggingSplit || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onMove = (e: MouseEvent) => {
      const ratio = Math.min(0.68, Math.max(0.28, e.clientX / window.innerWidth));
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

  const activeLangMeta = SUPPORTED_LANGUAGES.find((l) => l.id === language);

  const tabMeta: Array<{ key: LeftTab; label: string }> = [
    { key: 'description', label: 'Description' },
    { key: 'editorial', label: 'Editorial' },
    { key: 'submissions', label: `Submissions (${submissions.length})` },
    { key: 'discussions', label: `Discussions (${discussions.length})` },
    { key: 'hints', label: 'Hints' },
  ];

  const leftPane = problem ? (
    <View style={styles.leftInner}>
      {/* 5-Tab Bar */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabBarScroll}
        contentContainerStyle={styles.tabBarContent}
      >
        {tabMeta.map((tab) => {
          const active = leftTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setLeftTab(tab.key)}
              style={(state) => [
                styles.tabItem,
                active && styles.tabItemActive,
                !active && isHovered(state) && styles.tabItemHover,
              ]}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {leftTab === 'description' ? (
        <View style={styles.tabBody}>
          <Text style={styles.problemTitle}>{problem.title}</Text>
          <View style={styles.badges}>
            <Badge
              label={problem.difficulty}
              tone={
                problem.difficulty === Difficulty.EASY
                  ? 'success'
                  : problem.difficulty === Difficulty.HARD
                    ? 'danger'
                    : 'warning'
              }
              size="sm"
            />
            {problem.tags.map((tag) => (
              <Badge key={tag.id} label={tag.name} size="sm" />
            ))}
          </View>

          <Card style={styles.statementCard}>
            <MarkdownText content={problem.description} />
          </Card>

          {problem.sampleTestCases.map((tc, idx) => (
            <View key={tc.id} style={styles.exampleCard}>
              <Text style={styles.exampleHeading}>Example {idx + 1}</Text>
              <View style={styles.exampleInner}>
                <Text style={styles.exampleLabel}>Input</Text>
                <Text style={styles.mono}>{tc.input || '—'}</Text>
                <Text style={[styles.exampleLabel, { marginTop: 6 }]}>Expected Output</Text>
                <Text style={styles.mono}>{tc.expectedOutput || '—'}</Text>
              </View>
            </View>
          ))}

          {problem.constraints ? (
            <View style={styles.constraintsCard}>
              <Text style={styles.constraintsTitle}>Constraints</Text>
              <Text style={styles.mono}>{problem.constraints}</Text>
            </View>
          ) : null}

          {problem.sqlSetupSql ? (
            <Card>
              <Text style={styles.sectionTitle}>SQLite Table Schema & Seed Data</Text>
              <Text style={styles.mono}>{problem.sqlSetupSql}</Text>
            </Card>
          ) : null}
        </View>
      ) : null}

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

      {leftTab === 'submissions' ? (
        <View style={styles.tabBody}>
          {submissions.length === 0 ? (
            <Card>
              <Text style={styles.muted}>No submissions yet for this problem.</Text>
            </Card>
          ) : (
            <View style={styles.subTable}>
              {submissions.map((sub) => (
                <Pressable
                  key={sub.id}
                  onPress={() => void loadSubmissionIntoEditor(sub.id)}
                  style={(state) => [styles.subRow, isHovered(state) && styles.subRowHover]}
                >
                  <View style={styles.subRowTop}>
                    <Badge
                      label={sub.verdict.replace(/_/g, ' ')}
                      tone={sub.verdict === Verdict.ACCEPTED ? 'success' : 'warning'}
                      size="sm"
                    />
                    <Text style={styles.subLang}>{sub.language.toUpperCase()}</Text>
                  </View>
                  <Text style={styles.muted}>
                    {sub.executionTimeMs !== null ? `${sub.executionTimeMs} ms` : '—'}
                    {sub.memoryKb !== null ? ` · ${(sub.memoryKb / 1024).toFixed(1)} MB` : ''} ·{' '}
                    {new Date(sub.createdAt).toLocaleString()} (tap to load)
                  </Text>
                </Pressable>
              ))}
            </View>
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
              style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
            />
            <Button
              label="Post Discussion"
              size="sm"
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

      {leftTab === 'hints' ? (
        <View style={styles.tabBody}>
          <Card>
            <Text style={styles.sectionTitle}>AI Tools & Guided Hints</Text>
            <Text style={styles.muted}>
              Progressive hints guide you without spoiling the full solution.
              {assessmentId ? ' Disabled during active assessments.' : ''}
            </Text>
            <View style={styles.aiButtonRow}>
              <View style={{ flex: 1 }}>
                <Button
                  label={hintTier < 3 ? `Reveal Hint (${hintTier}/3)` : 'Refresh Hint 3'}
                  variant="secondary"
                  size="sm"
                  onPress={() => void handleRequestHint()}
                  loading={isLoadingHint}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  label="Edge Cases"
                  variant="secondary"
                  size="sm"
                  onPress={() => void handleGenerateTestCases()}
                  loading={isGeneratingCases}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  label="Analyze Big-O"
                  variant="secondary"
                  size="sm"
                  onPress={() => void handleAnalyzeComplexity()}
                  loading={isAnalyzingComplexity}
                />
              </View>
            </View>
          </Card>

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
                    <Badge label={`Tier ${tier}`} tone="warning" size="sm" />
                    <MarkdownText content={hintsByTier[tier]!} />
                  </View>
                ) : null,
              )}
            </Card>
          ) : null}

          {complexityResult ? (
            <Card>
              <View style={styles.rowBetween}>
                <Text style={styles.sectionTitle}>Big-O Complexity Analysis</Text>
                <View style={styles.badges}>
                  <Badge label={`Time: ${complexityResult.timeComplexity}`} tone="info" size="sm" />
                  <Badge
                    label={`Space: ${complexityResult.spaceComplexity}`}
                    tone="success"
                    size="sm"
                  />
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
        </View>
      ) : null}
    </View>
  ) : null;

  return (
    <View style={styles.screenRoot}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Top Workspace Header Bar */}
      <View style={styles.topHeader}>
        {/* Left: Back + Brand + Breadcrumb + Difficulty & Topics */}
        <View style={styles.headerLeft}>
          <Pressable
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Back to problems"
            style={(state) => [styles.headerIconBtn, isHovered(state) && styles.btnHover]}
          >
            <Icon name="chevronLeft" size={16} color={colors.textSecondary} />
          </Pressable>
          <View style={styles.brandChip}>
            <Icon name="code" size={14} color="#10B981" />
            {isWide ? <Text style={styles.brandName}>CodeArena</Text> : null}
          </View>
          <Text style={styles.slash}>/</Text>
          <Text style={styles.breadcrumbTitle} numberOfLines={1}>
            {problem ? problem.title : 'Problem Workspace'}
          </Text>
          {problem && isWide ? (
            <Badge
              label={problem.difficulty}
              tone={
                problem.difficulty === Difficulty.EASY
                  ? 'success'
                  : problem.difficulty === Difficulty.HARD
                    ? 'danger'
                    : 'warning'
              }
              size="sm"
            />
          ) : null}
          {problem && isWide
            ? problem.tags.slice(0, 3).map((tag) => (
                <View key={tag.id} style={styles.topicMini}>
                  <Text style={styles.topicMiniText}>{tag.name}</Text>
                </View>
              ))
            : null}
        </View>

        {/* Center: Live Timer + Submissions + Real Status */}
        {isWide && problem ? (
          <View style={styles.headerCenter}>
            <Pressable
              onPress={() => setTimerPaused((p) => !p)}
              accessibilityRole="button"
              accessibilityLabel={timerPaused ? 'Resume timer' : 'Pause timer'}
              style={styles.timerChip}
            >
              <Text style={styles.timerText}>
                {timerPaused ? 'II ' : ''}
                {formatTimer(elapsedSeconds)}
              </Text>
            </Pressable>
            <Text style={styles.headerMeta}>Submissions: {submissions.length}</Text>
            {assessmentId ? (
              <Badge label="Assessment" tone="warning" size="sm" />
            ) : hasSolved ? (
              <Badge label="Solved" tone="success" size="sm" />
            ) : null}
          </View>
        ) : null}

        {/* Right: Language Dropdown + Settings + Fullscreen */}
        <View style={styles.headerRight}>
          <View style={styles.langDropdownWrap}>
            <Pressable
              onPress={() => setLangMenuOpen((p) => !p)}
              accessibilityRole="button"
              accessibilityLabel="Select language"
              style={(state) => [styles.langSelectBtn, isHovered(state) && styles.btnHover]}
            >
              <Icon name="code" size={12.5} color="#10B981" />
              <Text style={styles.langSelectText}>
                {activeLangMeta?.label ?? language.toUpperCase()}
              </Text>
              <Text style={styles.chevronDown}>▾</Text>
            </Pressable>

            {langMenuOpen ? (
              <View style={styles.langMenu}>
                {SUPPORTED_LANGUAGES.map((opt) => {
                  const active = opt.id === language;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => {
                        setLanguage(opt.id);
                        setLangMenuOpen(false);
                      }}
                      style={(state) => [
                        styles.langMenuItem,
                        active && styles.langMenuItemActive,
                        isHovered(state) && styles.btnHover,
                      ]}
                    >
                      <Text style={[styles.langMenuText, active && styles.langMenuTextActive]}>
                        {opt.label}
                      </Text>
                      {active ? <Icon name="checkCircle" size={12} color="#10B981" /> : null}
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>

          <Pressable
            onPress={() => setSettingsOpen((p) => !p)}
            accessibilityRole="button"
            accessibilityLabel="Editor settings"
            style={(state) => [
              styles.headerIconBtn,
              settingsOpen && styles.headerIconBtnActive,
              isHovered(state) && styles.btnHover,
            ]}
          >
            <Text style={styles.gearGlyph}>⚙</Text>
          </Pressable>

          {Platform.OS === 'web' ? (
            <Pressable
              onPress={handleToggleFullscreen}
              accessibilityRole="button"
              accessibilityLabel="Toggle fullscreen"
              style={(state) => [styles.headerIconBtn, isHovered(state) && styles.btnHover]}
            >
              <Text style={styles.gearGlyph}>{isPageFullscreen ? '⤡' : '⤢'}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {isLoading ? (
        <View style={styles.loaderWrap}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : null}

      {problem ? (
        isWide ? (
          <View ref={splitContainerRef} style={styles.splitContainer}>
            <ScrollView
              style={{ flex: splitRatio }}
              contentContainerStyle={styles.leftScrollContent}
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
              contentContainerStyle={styles.rightScrollContent}
            >
              <EditorWorkspace
                problemId={problem.id}
                assessmentId={assessmentId}
                sampleTestCases={problem.sampleTestCases}
                initialStdin={firstSampleInput}
                language={language}
                onLanguageChange={setLanguage}
                settingsOpen={settingsOpen}
                externalCode={externalCode}
                externalCustomStdin={externalCustomStdin}
                onRunCode={handleRunCode}
                onSubmitCode={handleSubmitCode}
                onEditorChange={(state) => {
                  liveEditorRef.current = state;
                }}
                sampleResults={sampleResults}
                verdictSummary={verdictSummary}
                benchmark={benchmark}
                outputText={outputText}
                actualStdout={actualStdout}
                errorText={errorText}
                isExecuting={isExecuting}
                isWide={isWide}
              />
            </ScrollView>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.mobileScroll}>
            {leftPane}
            <EditorWorkspace
              problemId={problem.id}
              assessmentId={assessmentId}
              sampleTestCases={problem.sampleTestCases}
              initialStdin={firstSampleInput}
              language={language}
              onLanguageChange={setLanguage}
              settingsOpen={settingsOpen}
              externalCode={externalCode}
              externalCustomStdin={externalCustomStdin}
              onRunCode={handleRunCode}
              onSubmitCode={handleSubmitCode}
              onEditorChange={(state) => {
                liveEditorRef.current = state;
              }}
              sampleResults={sampleResults}
              verdictSummary={verdictSummary}
              benchmark={benchmark}
              outputText={outputText}
              actualStdout={actualStdout}
              errorText={errorText}
              isExecuting={isExecuting}
              isWide={false}
            />
          </ScrollView>
        )
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: '#09090B',
  },
  topHeader: {
    height: 52,
    paddingHorizontal: 12,
    backgroundColor: '#0E0E11',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    zIndex: 50,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  brandChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  brandName: {
    color: colors.text,
    fontSize: 13.5,
    fontWeight: '700',
  },
  slash: {
    color: colors.textMuted,
    fontSize: 13,
  },
  breadcrumbTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  topicMini: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  topicMiniText: {
    color: colors.textSecondary,
    fontSize: 10.5,
    fontWeight: '600',
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    height: 32,
    borderRadius: radius.full,
    backgroundColor: '#141418',
    borderWidth: 1,
    borderColor: colors.border,
  },
  timerChip: {
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  timerText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  headerMeta: {
    color: colors.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    position: 'relative',
    zIndex: 60,
  },
  langDropdownWrap: {
    position: 'relative',
    zIndex: 60,
  },
  langSelectBtn: {
    height: 32,
    paddingHorizontal: 10,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderBright,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  langSelectText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  chevronDown: {
    color: colors.textMuted,
    fontSize: 10,
  },
  langMenu: {
    position: 'absolute',
    top: 38,
    right: 0,
    width: 150,
    backgroundColor: '#141418',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderBright,
    padding: 4,
    gap: 2,
    zIndex: 100,
    ...(Platform.OS === 'web'
      ? ({ boxShadow: '0 16px 40px rgba(0, 0, 0, 0.72)' } as object)
      : {}),
  },
  langMenuItem: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  langMenuItemActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
  },
  langMenuText: {
    color: colors.textSecondary,
    fontSize: 12.5,
    fontWeight: '500',
  },
  langMenuTextActive: {
    color: '#34D399',
    fontWeight: '700',
  },
  headerIconBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  headerIconBtnActive: {
    borderColor: 'rgba(16, 185, 129, 0.45)',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
  },
  gearGlyph: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  btnHover: {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.borderBright,
  },
  loaderWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splitContainer: {
    flex: 1,
    flexDirection: 'row',
  },
  splitDivider: {
    width: 5,
    backgroundColor: colors.border,
    // @ts-expect-error web cursor style
    cursor: 'col-resize',
  },
  leftScrollContent: {
    padding: 12,
    paddingBottom: 32,
  },
  rightScrollContent: {
    padding: 12,
    paddingBottom: 32,
  },
  mobileScroll: {
    padding: 12,
    gap: 16,
    paddingBottom: 40,
  },
  leftInner: {
    gap: 12,
  },
  tabBarScroll: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tabBarContent: {
    gap: 4,
    paddingBottom: 6,
  },
  tabItem: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radius.md,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  tabItemHover: {
    backgroundColor: colors.surfaceAlt,
  },
  tabItemActive: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderBright,
  },
  tabText: {
    color: colors.textSecondary,
    fontSize: 12.5,
    fontWeight: '600',
  },
  tabTextActive: {
    color: colors.text,
  },
  tabBody: {
    gap: 12,
  },
  problemTitle: {
    color: colors.text,
    fontSize: 21,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  statementCard: {
    padding: 14,
  },
  exampleCard: {
    gap: 6,
  },
  exampleHeading: {
    color: colors.text,
    fontSize: 13.5,
    fontWeight: '700',
  },
  exampleInner: {
    backgroundColor: '#111114',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 3,
  },
  exampleLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  constraintsCard: {
    backgroundColor: 'rgba(16, 185, 129, 0.06)',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.25)',
    padding: 12,
    gap: 6,
  },
  constraintsTitle: {
    color: '#34D399',
    fontSize: 13,
    fontWeight: '700',
  },
  subTable: {
    gap: 8,
  },
  subRow: {
    backgroundColor: '#111114',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 5,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  subRowHover: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.borderBright,
  },
  subRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  subLang: {
    color: colors.textSecondary,
    fontSize: 11.5,
    fontWeight: '700',
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 14.5,
    fontWeight: '600',
  },
  mono: {
    color: colors.text,
    fontFamily: 'monospace',
    fontSize: 12.5,
  },
  muted: {
    color: colors.textMuted,
    fontSize: 12.5,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  upvote: {
    color: colors.success,
    fontSize: 13.5,
    fontWeight: '700',
  },
  aiButtonRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  tipText: {
    color: colors.text,
    fontSize: 12.5,
    fontWeight: '600',
  },
  edgeCaseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  loadCaseBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.45)',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  loadCaseText: {
    color: '#34D399',
    fontSize: 11.5,
    fontWeight: '700',
  },
  hintTierCard: {
    gap: 6,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 10,
    color: colors.text,
    fontSize: 13.5,
  },
});

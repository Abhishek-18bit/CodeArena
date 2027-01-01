import {
  Language,
  Verdict,
  type SubmissionBenchmarkData,
  type SubmissionTestResult,
  type TestCaseSample,
} from '@codearena/shared-types';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { getStarterCode, SUPPORTED_LANGUAGES } from '../../constants/editor';
import { apiClient } from '../../lib/api';
import { useAuthStore } from '../../stores/auth.store';
import { useEditorStore } from '../../stores/editor.store';
import { colors, radius, spacing } from '../../theme/tokens';
import { Badge } from '../ui/Badge';
import { Icon } from '../ui/Icons';
import { CodeEditor } from './CodeEditor';

const LANGUAGE_FILENAMES: Record<Language, string> = {
  [Language.CPP]: 'solution.cpp',
  [Language.PYTHON]: 'solution.py',
  [Language.JAVA]: 'Solution.java',
  [Language.JAVASCRIPT]: 'solution.js',
  [Language.TYPESCRIPT]: 'solution.ts',
  [Language.GO]: 'main.go',
  [Language.RUST]: 'main.rs',
  [Language.SQL]: 'solution.sql',
};

function isHovered(state: unknown): boolean {
  return Boolean((state as { hovered?: boolean }).hovered);
}

export interface VerdictSummary {
  verdict: Verdict;
  runtimeMs: number | null;
  memoryKb: number | null;
}

interface EditorWorkspaceProps {
  problemId: string;
  assessmentId?: string;
  sampleTestCases?: TestCaseSample[];
  initialStdin?: string;
  language?: Language;
  onLanguageChange?: (lang: Language) => void;
  settingsOpen?: boolean;
  externalCode?: { language: Language; code: string; nonce: number } | null;
  externalCustomStdin?: { stdin: string; nonce: number } | null;
  onRunCode?: (payload: {
    language: Language;
    sourceCode: string;
    stdin: string;
  }) => Promise<void> | void;
  onSubmitCode?: (payload: { language: Language; sourceCode: string }) => Promise<void> | void;
  onEditorChange?: (payload: { language: Language; sourceCode: string }) => void;
  sampleResults?: SubmissionTestResult[];
  verdictSummary?: VerdictSummary | null;
  benchmark?: SubmissionBenchmarkData | null;
  outputText?: string | null;
  actualStdout?: string | null;
  errorText?: string | null;
  isExecuting?: boolean;
  isWide?: boolean;
}

export function EditorWorkspace({
  problemId,
  assessmentId,
  sampleTestCases = [],
  initialStdin = '',
  language: controlledLanguage,
  onLanguageChange,
  settingsOpen = false,
  externalCode,
  externalCustomStdin,
  onRunCode,
  onSubmitCode,
  onEditorChange,
  sampleResults = [],
  verdictSummary = null,
  benchmark = null,
  outputText,
  actualStdout,
  errorText,
  isExecuting = false,
  isWide = true,
}: EditorWorkspaceProps) {
  const {
    theme,
    fontSize,
    toggleTheme,
    increaseFontSize,
    decreaseFontSize,
    loadDraft,
    saveDraft,
  } = useEditorStore();

  const userId = useAuthStore((state) => state.user?.id);
  const [internalLanguage, setInternalLanguage] = useState<Language>(Language.CPP);
  const language = controlledLanguage ?? internalLanguage;
  const setLanguage = (next: Language) => {
    setInternalLanguage(next);
    onLanguageChange?.(next);
  };

  const [code, setCode] = useState<string>(getStarterCode(Language.CPP));
  const [selectedCaseIdx, setSelectedCaseIdx] = useState<number>(0);
  const [customStdin, setCustomStdin] = useState<string>(initialStdin);
  const [localStatus, setLocalStatus] = useState<string | null>(null);
  const [consoleCollapsed, setConsoleCollapsed] = useState(false);
  const [editorExpanded, setEditorExpanded] = useState(false);
  const [cursorPos, setCursorPos] = useState<{ line: number; col: number }>({ line: 1, col: 1 });
  const [diagnostics, setDiagnostics] = useState<{ errors: number; warnings: number } | null>(null);
  const lastSavedSnapshotRef = useRef<string>('');

  const isCustomTab = selectedCaseIdx === sampleTestCases.length;
  const activeSample = !isCustomTab ? sampleTestCases[selectedCaseIdx] : undefined;
  const activeStdin = isCustomTab ? customStdin : (activeSample?.input ?? customStdin);

  useEffect(() => {
    let active = true;
    void loadDraft(problemId, language).then((draft) => {
      if (active) {
        setCode(draft);
        onEditorChange?.({ language, sourceCode: draft });
      }
    });
    return () => {
      active = false;
    };
  }, [problemId, language, userId, loadDraft]);

  useEffect(() => {
    if (!externalCode) return;
    setLanguage(externalCode.language);
    setCode(externalCode.code);
    onEditorChange?.({ language: externalCode.language, sourceCode: externalCode.code });
    void saveDraft(problemId, externalCode.language, externalCode.code);
  }, [externalCode, problemId, saveDraft]);

  useEffect(() => {
    if (!externalCustomStdin) return;
    setSelectedCaseIdx(sampleTestCases.length);
    setCustomStdin(externalCustomStdin.stdin);
    setConsoleCollapsed(false);
  }, [externalCustomStdin, sampleTestCases.length]);

  useEffect(() => {
    if (!assessmentId) return;
    const timer = setInterval(() => {
      if (code && code !== lastSavedSnapshotRef.current) {
        lastSavedSnapshotRef.current = code;
        void apiClient.enterprise
          .saveSnapshot(assessmentId, { problemId, language, sourceCode: code })
          .catch(() => {});
      }
    }, 12_000);
    return () => clearInterval(timer);
  }, [assessmentId, problemId, language, code]);

  function handleCodeChange(nextCode: string) {
    setCode(nextCode);
    onEditorChange?.({ language, sourceCode: nextCode });
    void saveDraft(problemId, language, nextCode);
  }

  function handleReset() {
    const template = getStarterCode(language);
    setCode(template);
    void saveDraft(problemId, language, template);
    setLocalStatus('Reset to starter template');
  }

  async function handleRun() {
    setLocalStatus(null);
    setConsoleCollapsed(false);
    if (onRunCode) {
      await onRunCode({ language, sourceCode: code, stdin: activeStdin });
      return;
    }
    setLocalStatus('Code execution worker is starting up.');
  }

  async function handleSubmit() {
    setLocalStatus(null);
    setConsoleCollapsed(false);
    if (onSubmitCode) {
      await onSubmitCode({ language, sourceCode: code });
      return;
    }
    setLocalStatus('Submission evaluation is starting up.');
  }

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (isExecuting) return;
        void handleSubmit();
      } else if ((e.ctrlKey || e.metaKey) && e.key === "'") {
        e.preventDefault();
        if (isExecuting) return;
        void handleRun();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Only match non-hidden sample results strictly (never leak hidden test data)
  const publicSampleResults = sampleResults.filter((r) => !r.isHidden);
  const resultForSample = (sample: TestCaseSample, idx: number): SubmissionTestResult | undefined =>
    publicSampleResults.find((r) => r.testCaseId === sample.id) ?? publicSampleResults[idx];

  const activeSampleResult = activeSample
    ? resultForSample(activeSample, selectedCaseIdx)
    : undefined;

  const passedCount = sampleTestCases.filter(
    (tc, idx) => resultForSample(tc, idx)?.verdict === Verdict.ACCEPTED,
  ).length;
  const failedCount = sampleTestCases.filter((tc, idx) => {
    const r = resultForSample(tc, idx);
    return r && r.verdict !== Verdict.ACCEPTED && r.verdict !== Verdict.PENDING;
  }).length;

  const activeLangMeta = SUPPORTED_LANGUAGES.find((l) => l.id === language);
  const lineCount = code.split('\n').length;

  const expectedTrimmed = activeSample?.expectedOutput.trim();
  const actualRaw = activeSampleResult?.stdout ?? actualStdout ?? null;
  const actualTrimmed = actualRaw !== null ? actualRaw.trim() : null;
  const sampleMatched =
    expectedTrimmed !== undefined && actualTrimmed !== null
      ? expectedTrimmed === actualTrimmed
      : activeSampleResult
        ? activeSampleResult.verdict === Verdict.ACCEPTED
        : null;

  const expectedLines = expectedTrimmed !== undefined ? expectedTrimmed.split('\n') : [];
  const actualLines = actualTrimmed !== null ? actualTrimmed.split('\n') : [];
  const maxDiffLines = Math.max(expectedLines.length, actualLines.length);

  const editorHeight = editorExpanded ? 540 : consoleCollapsed ? 480 : isWide ? 360 : 320;

  return (
    <View style={styles.root}>
      {/* Editor Card */}
      <View style={styles.editorCard}>
        {/* File Tab & Actions Toolbar */}
        <View style={styles.editorToolbar}>
          <View style={styles.editorTabLeft}>
            <View style={styles.fileTab}>
              <Icon name="code" size={12.5} color="#10B981" />
              <Text style={styles.fileTabText}>{LANGUAGE_FILENAMES[language]}</Text>
            </View>
            <View style={styles.langPillMini}>
              <Text style={styles.langPillMiniText}>
                {activeLangMeta?.label ?? language.toUpperCase()}
              </Text>
            </View>
          </View>

          <View style={styles.editorTabRight}>
            <Pressable
              onPress={handleReset}
              accessibilityRole="button"
              accessibilityLabel="Reset code"
              style={(state) => [styles.toolBtn, isHovered(state) && styles.toolBtnHover]}
            >
              <Text style={styles.toolBtnText}>Reset Code</Text>
            </Pressable>
            <Pressable
              onPress={() => setEditorExpanded((p) => !p)}
              accessibilityRole="button"
              accessibilityLabel={editorExpanded ? 'Collapse editor' : 'Expand editor'}
              style={(state) => [styles.toolBtn, isHovered(state) && styles.toolBtnHover]}
            >
              <Text style={styles.toolBtnText}>{editorExpanded ? 'Compact' : 'Expand'}</Text>
            </Pressable>
          </View>
        </View>

        {/* Collapsible Editor Settings Strip (toggled from header gear icon) */}
        {settingsOpen ? (
          <View style={styles.settingsStrip}>
            <Text style={styles.settingsLabel}>Font Size: {fontSize}px</Text>
            <View style={styles.settingsGroup}>
              <Pressable onPress={decreaseFontSize} style={styles.toolBtn}>
                <Text style={styles.toolBtnText}>A-</Text>
              </Pressable>
              <Pressable onPress={increaseFontSize} style={styles.toolBtn}>
                <Text style={styles.toolBtnText}>A+</Text>
              </Pressable>
              <Pressable onPress={toggleTheme} style={styles.toolBtn}>
                <Text style={styles.toolBtnText}>{theme === 'dark' ? 'Theme: Dark' : 'Theme: Light'}</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <CodeEditor
          language={language}
          value={code}
          theme={theme}
          fontSize={fontSize}
          height={editorHeight}
          onChange={handleCodeChange}
          onCursorChange={setCursorPos}
          onDiagnosticsChange={setDiagnostics}
        />

        {/* Real Bottom Status Bar */}
        <View style={styles.statusBar}>
          <View style={styles.statusLeft}>
            <Text style={styles.statusText}>
              {activeLangMeta?.label ?? language.toUpperCase()} · {lineCount} lines · Ln{' '}
              {cursorPos.line}, Col {cursorPos.col}
            </Text>
          </View>
          <View style={styles.statusRight}>
            {diagnostics ? (
              <Text style={styles.statusText}>
                {diagnostics.errors} errors · {diagnostics.warnings} warnings
              </Text>
            ) : Platform.OS === 'web' ? (
              <Text style={styles.statusText}>Ctrl+Enter Submit · Ctrl+&apos; Run</Text>
            ) : null}
          </View>
        </View>
      </View>

      {/* Collapsible Test Console Pane */}
      <View style={styles.consoleCard}>
        {/* Console Header */}
        <Pressable
          onPress={() => setConsoleCollapsed((p) => !p)}
          style={styles.consoleHeader}
        >
          <View style={styles.consoleHeadLeft}>
            <Text style={styles.consoleTitle}>&gt;_ Test Console</Text>
            {passedCount > 0 ? (
              <Badge label={`${passedCount} Passed`} tone="success" size="sm" />
            ) : null}
            {failedCount > 0 ? (
              <Badge label={`${failedCount} Failed`} tone="danger" size="sm" />
            ) : null}
          </View>
          <Text style={styles.consoleToggle}>
            {consoleCollapsed ? 'Expand ▲' : 'Collapse ▼'}
          </Text>
        </Pressable>

        {!consoleCollapsed ? (
          <View style={styles.consoleBody}>
            {/* Case Selector Pills */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.casePillsRow}
            >
              {sampleTestCases.map((tc, idx) => {
                const res = resultForSample(tc, idx);
                const passed = res?.verdict === Verdict.ACCEPTED;
                const failed = res && res.verdict !== Verdict.ACCEPTED && res.verdict !== Verdict.PENDING;
                const active = selectedCaseIdx === idx;
                return (
                  <Pressable
                    key={tc.id}
                    onPress={() => setSelectedCaseIdx(idx)}
                    style={[
                      styles.casePill,
                      active && styles.casePillActive,
                      passed && styles.casePillPassed,
                      failed && styles.casePillFailed,
                    ]}
                  >
                    {passed ? (
                      <Icon name="checkCircle" size={12} color="#22C55E" />
                    ) : failed ? (
                      <Icon name="close" size={12} color="#EF4444" />
                    ) : null}
                    <Text
                      style={[
                        styles.casePillText,
                        active && styles.casePillTextActive,
                        passed && styles.casePillTextPassed,
                        failed && styles.casePillTextFailed,
                      ]}
                    >
                      Case {idx + 1}
                      {passed ? ' (Passed)' : failed ? ' (Failed)' : ''}
                    </Text>
                  </Pressable>
                );
              })}

              <Pressable
                onPress={() => setSelectedCaseIdx(sampleTestCases.length)}
                style={[styles.casePill, isCustomTab && styles.casePillActive]}
              >
                <Text style={[styles.casePillText, isCustomTab && styles.casePillTextActive]}>
                  + Custom Testcase
                </Text>
              </Pressable>
            </ScrollView>

            {/* Sample Case 3-Column Strip OR Custom Stdin */}
            {isCustomTab ? (
              <View style={styles.customBox}>
                <Text style={styles.colLabel}>Custom Input (stdin)</Text>
                <TextInput
                  multiline
                  value={customStdin}
                  onChangeText={setCustomStdin}
                  placeholder="Enter custom input..."
                  placeholderTextColor={colors.textMuted}
                  style={styles.stdinInput}
                />
                {outputText || errorText ? (
                  <View style={styles.customOutBox}>
                    <Text style={styles.colLabel}>Output</Text>
                    {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}
                    {outputText ? <Text style={styles.mono}>{outputText}</Text> : null}
                  </View>
                ) : null}
              </View>
            ) : activeSample ? (
              <View style={[styles.stripGrid, !isWide && styles.stripGridMobile]}>
                <View style={styles.stripCol}>
                  <Text style={styles.colLabel}>Input</Text>
                  <Text style={styles.mono}>{activeSample.input || '—'}</Text>
                </View>
                <View style={styles.stripCol}>
                  <Text style={styles.colLabel}>Expected</Text>
                  <Text style={styles.mono}>{activeSample.expectedOutput || '—'}</Text>
                </View>
                <View style={styles.stripCol}>
                  <View style={styles.outLabelRow}>
                    <Text style={styles.colLabel}>Output</Text>
                    {sampleMatched === true ? (
                      <Text style={styles.matchOk}>Match ✓</Text>
                    ) : sampleMatched === false ? (
                      <Text style={styles.matchBad}>Mismatch</Text>
                    ) : null}
                  </View>
                  <Text
                    style={[
                      styles.mono,
                      sampleMatched === true && styles.outputOk,
                      sampleMatched === false && styles.outputBad,
                    ]}
                  >
                    {actualTrimmed !== null ? actualTrimmed || '(empty)' : '—'}
                  </Text>
                </View>
              </View>
            ) : (
              <Text style={styles.muted}>No sample test cases. Use + Custom Testcase to run input.</Text>
            )}

            {/* Diff View when mismatch */}
            {!isCustomTab && sampleMatched === false && maxDiffLines > 0 ? (
              <View style={styles.diffBox}>
                <Text style={styles.colLabel}>Expected vs Actual Diff</Text>
                {Array.from({ length: maxDiffLines }, (_, lineIdx) => {
                  const exp = expectedLines[lineIdx] ?? '';
                  const act = actualLines[lineIdx] ?? '';
                  const same = exp === act;
                  return (
                    <View key={lineIdx} style={[styles.diffRow, !same && styles.diffMismatch]}>
                      <Text style={styles.diffExp}>{same ? `  ${exp}` : `+ ${exp}`}</Text>
                      <Text style={same ? styles.diffMatch : styles.diffAct}>
                        {same ? `  ${act}` : `- ${act}`}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ) : null}

            {/* Compile/Runtime Error */}
            {!isCustomTab && errorText ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorText}</Text>
              </View>
            ) : null}

            {/* Runtime / Memory Percentile Benchmark Card (after ACCEPTED submit) */}
            {benchmark ? (
              <View style={styles.benchCard}>
                <View style={styles.benchHead}>
                  <Text style={styles.benchTitle}>
                    Performance ({benchmark.language.toUpperCase()})
                  </Text>
                  <Badge label={`Sample: ${benchmark.sampleCount} AC`} tone="success" size="sm" />
                </View>
                <View style={styles.benchMetrics}>
                  <View style={styles.benchItem}>
                    <Text style={styles.benchVal}>Beats {benchmark.runtimePercentile}%</Text>
                    <Text style={styles.muted}>
                      Runtime: {benchmark.executionTimeMs} ms (Fastest {benchmark.fastestMs} ms)
                    </Text>
                  </View>
                  <View style={styles.benchItem}>
                    <Text style={styles.benchVal}>Beats {benchmark.memoryPercentile}%</Text>
                    <Text style={styles.muted}>Memory: {benchmark.memoryKb} KB</Text>
                  </View>
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Sticky Action Footer */}
        <View style={styles.footer}>
          <View style={styles.footerBtns}>
            <Pressable
              onPress={handleRun}
              disabled={isExecuting}
              accessibilityRole="button"
              accessibilityLabel="Run Code"
              style={(state) => [
                styles.runBtn,
                isHovered(state) && styles.runBtnHover,
                isExecuting && styles.disabledBtn,
              ]}
            >
              {isExecuting ? (
                <ActivityIndicator size="small" color={colors.text} />
              ) : (
                <>
                  <Icon name="play" size={12} color={colors.textSecondary} />
                  <Text style={styles.runBtnText}>Run Code</Text>
                </>
              )}
            </Pressable>

            <Pressable
              onPress={handleSubmit}
              disabled={isExecuting}
              accessibilityRole="button"
              accessibilityLabel="Submit"
              style={(state) => [
                styles.submitBtn,
                isHovered(state) && styles.submitBtnHover,
                isExecuting && styles.disabledBtn,
              ]}
            >
              {isExecuting ? (
                <ActivityIndicator size="small" color="#09090B" />
              ) : (
                <>
                  <Text style={styles.submitBtnText}>Submit</Text>
                  {Platform.OS === 'web' ? (
                    <View style={styles.shortcutTag}>
                      <Text style={styles.shortcutText}>Ctrl+Enter</Text>
                    </View>
                  ) : null}
                </>
              )}
            </Pressable>
          </View>

          <Text style={styles.summaryLine} numberOfLines={1}>
            {isExecuting
              ? 'Running on isolated worker...'
              : verdictSummary
                ? `${verdictSummary.verdict.replace(/_/g, ' ')}` +
                  (verdictSummary.runtimeMs !== null ? ` · Runtime: ${verdictSummary.runtimeMs}ms` : '') +
                  (verdictSummary.memoryKb !== null
                    ? ` · Memory: ${(verdictSummary.memoryKb / 1024).toFixed(1)} MB`
                    : '')
                : localStatus ?? (outputText ? outputText.split('\n')[0] : 'Ready')}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 10,
  },
  editorCard: {
    backgroundColor: '#0A0A0B',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  editorToolbar: {
    height: 40,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#111114',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 8,
  },
  editorTabLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fileTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
    backgroundColor: '#1B1B1F',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  fileTabText: {
    color: colors.text,
    fontSize: 12,
    fontFamily: 'monospace',
    fontWeight: '600',
  },
  langPillMini: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.28)',
  },
  langPillMiniText: {
    color: '#34D399',
    fontSize: 10.5,
    fontWeight: '700',
  },
  editorTabRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toolBtn: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  toolBtnHover: {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.borderBright,
  },
  toolBtnText: {
    color: colors.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  settingsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: '#141418',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  settingsLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  settingsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusBar: {
    height: 28,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#111114',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  statusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusText: {
    color: colors.textMuted,
    fontSize: 11,
    fontFamily: 'monospace',
  },
  consoleCard: {
    backgroundColor: '#111114',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  consoleHeader: {
    height: 38,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  consoleHeadLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  consoleTitle: {
    color: colors.text,
    fontSize: 12.5,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  consoleToggle: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  consoleBody: {
    padding: 12,
    gap: 10,
  },
  casePillsRow: {
    gap: 6,
    alignItems: 'center',
  },
  casePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  casePillActive: {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.borderBright,
  },
  casePillPassed: {
    borderColor: 'rgba(34, 197, 94, 0.42)',
    backgroundColor: 'rgba(34, 197, 94, 0.10)',
  },
  casePillFailed: {
    borderColor: 'rgba(239, 68, 68, 0.42)',
    backgroundColor: 'rgba(239, 68, 68, 0.10)',
  },
  casePillText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  casePillTextActive: {
    color: colors.text,
  },
  casePillTextPassed: {
    color: '#34D399',
  },
  casePillTextFailed: {
    color: '#FCA5A5',
  },
  stripGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  stripGridMobile: {
    flexDirection: 'column',
  },
  stripCol: {
    flex: 1,
    backgroundColor: '#0A0A0B',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    gap: 4,
  },
  outLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  colLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  matchOk: {
    color: '#34D399',
    fontSize: 10.5,
    fontWeight: '700',
  },
  matchBad: {
    color: '#FCA5A5',
    fontSize: 10.5,
    fontWeight: '700',
  },
  outputOk: {
    color: '#34D399',
  },
  outputBad: {
    color: '#FCA5A5',
  },
  customBox: {
    gap: 6,
  },
  customOutBox: {
    backgroundColor: '#0A0A0B',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    gap: 4,
  },
  stdinInput: {
    minHeight: 72,
    backgroundColor: '#0A0A0B',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    color: colors.text,
    fontFamily: 'monospace',
    fontSize: 12.5,
    textAlignVertical: 'top',
  },
  diffBox: {
    backgroundColor: '#0A0A0B',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    gap: 4,
  },
  diffRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  diffMismatch: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
  },
  diffExp: {
    flex: 1,
    color: colors.success,
    fontFamily: 'monospace',
    fontSize: 11.5,
  },
  diffMatch: {
    flex: 1,
    color: colors.textMuted,
    fontFamily: 'monospace',
    fontSize: 11.5,
  },
  diffAct: {
    flex: 1,
    color: colors.danger,
    fontFamily: 'monospace',
    fontSize: 11.5,
  },
  errorBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.10)',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.30)',
    padding: 10,
  },
  errorText: {
    color: '#FCA5A5',
    fontFamily: 'monospace',
    fontSize: 12,
  },
  benchCard: {
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.28)',
    padding: 10,
    gap: 8,
  },
  benchHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  benchTitle: {
    color: '#34D399',
    fontSize: 12.5,
    fontWeight: '700',
  },
  benchMetrics: {
    flexDirection: 'row',
    gap: 12,
    flexWrap: 'wrap',
  },
  benchItem: {
    flex: 1,
    minWidth: 130,
    gap: 2,
  },
  benchVal: {
    color: colors.text,
    fontSize: 14.5,
    fontWeight: '700',
  },
  footer: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: '#0E0E11',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  footerBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  runBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderBright,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  runBtnHover: {
    backgroundColor: colors.surfaceElevated,
  },
  runBtnText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  submitBtn: {
    height: 36,
    paddingHorizontal: 16,
    borderRadius: radius.md,
    backgroundColor: '#10B981',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  submitBtnHover: {
    backgroundColor: '#059669',
  },
  submitBtnText: {
    color: '#09090B',
    fontSize: 13,
    fontWeight: '700',
  },
  shortcutTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(9, 9, 11, 0.22)',
  },
  shortcutText: {
    color: '#09090B',
    fontSize: 10,
    fontWeight: '700',
  },
  disabledBtn: {
    opacity: 0.55,
  },
  summaryLine: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
    flexShrink: 1,
  },
  mono: {
    color: colors.text,
    fontFamily: 'monospace',
    fontSize: 12.5,
  },
  muted: {
    color: colors.textMuted,
    fontSize: 12,
  },
});

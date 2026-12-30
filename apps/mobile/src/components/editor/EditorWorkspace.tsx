import { Language, type TestCaseSample } from '@codearena/shared-types';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { getStarterCode, SUPPORTED_LANGUAGES } from '../../constants/editor';
import { apiClient } from '../../lib/api';
import { useAuthStore } from '../../stores/auth.store';
import { useEditorStore } from '../../stores/editor.store';
import { colors, radius, spacing } from '../../theme/tokens';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { CodeEditor } from './CodeEditor';

interface EditorWorkspaceProps {
  problemId: string;
  assessmentId?: string;
  sampleTestCases?: TestCaseSample[];
  initialStdin?: string;
  externalCode?: { language: Language; code: string; nonce: number } | null;
  externalCustomStdin?: { stdin: string; nonce: number } | null;
  onRunCode?: (payload: { language: Language; sourceCode: string; stdin: string }) => Promise<void> | void;
  onSubmitCode?: (payload: { language: Language; sourceCode: string }) => Promise<void> | void;
  onEditorChange?: (payload: { language: Language; sourceCode: string }) => void;
  outputText?: string | null;
  actualStdout?: string | null;
  errorText?: string | null;
  isExecuting?: boolean;
}

export function EditorWorkspace({
  problemId,
  assessmentId,
  sampleTestCases = [],
  initialStdin = '',
  externalCode,
  externalCustomStdin,
  onRunCode,
  onSubmitCode,
  onEditorChange,
  outputText,
  actualStdout,
  errorText,
  isExecuting = false,
}: EditorWorkspaceProps) {
  const {
    theme,
    fontSize,
    isFullscreen,
    toggleTheme,
    increaseFontSize,
    decreaseFontSize,
    toggleFullscreen,
    loadDraft,
    saveDraft,
  } = useEditorStore();

  const userId = useAuthStore((state) => state.user?.id);
  const [language, setLanguage] = useState<Language>(Language.CPP);
  const [code, setCode] = useState<string>(getStarterCode(Language.CPP));
  const [selectedCaseIdx, setSelectedCaseIdx] = useState<number>(0);
  const [customStdin, setCustomStdin] = useState<string>(initialStdin);
  const [localStatus, setLocalStatus] = useState<string | null>(null);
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
    if (onRunCode) {
      await onRunCode({ language, sourceCode: code, stdin: activeStdin });
      return;
    }
    setLocalStatus('Code execution worker will be wired shortly.');
  }

  async function handleSubmit() {
    setLocalStatus(null);
    if (onSubmitCode) {
      await onSubmitCode({ language, sourceCode: code });
      return;
    }
    setLocalStatus('Submission evaluation will be wired shortly.');
  }

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (isExecuting) return;
        if (e.shiftKey) {
          void handleSubmit();
        } else {
          void handleRun();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const expectedTrimmed = activeSample?.expectedOutput.trim();
  const actualTrimmed = actualStdout?.trim();
  const sampleMatched =
    expectedTrimmed !== undefined && actualTrimmed !== undefined
      ? expectedTrimmed === actualTrimmed
      : null;
  const lineCount = code.split('\n').length;

  const expectedLines = expectedTrimmed !== undefined ? expectedTrimmed.split('\n') : [];
  const actualLines = actualTrimmed !== undefined ? actualTrimmed.split('\n') : [];
  const maxDiffLines = Math.max(expectedLines.length, actualLines.length);

  return (
    <View style={styles.root}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.toolbar}>
        {SUPPORTED_LANGUAGES.map((lang) => (
          <Pressable
            key={lang.id}
            onPress={() => setLanguage(lang.id)}
            style={[styles.pill, language === lang.id && styles.pillActive]}
          >
            <Text style={[styles.pillText, language === lang.id && styles.pillTextActive]}>
              {lang.label}
            </Text>
          </Pressable>
        ))}

        <Pressable onPress={decreaseFontSize} style={styles.pill}>
          <Text style={styles.pillText}>A-</Text>
        </Pressable>
        <Pressable onPress={increaseFontSize} style={styles.pill}>
          <Text style={styles.pillText}>A+</Text>
        </Pressable>
        <Pressable onPress={toggleTheme} style={styles.pill}>
          <Text style={styles.pillText}>{theme === 'dark' ? 'Light' : 'Dark'}</Text>
        </Pressable>
        <Pressable onPress={toggleFullscreen} style={styles.pill}>
          <Text style={styles.pillText}>{isFullscreen ? 'Exit Full' : 'Fullscreen'}</Text>
        </Pressable>
        <Pressable onPress={handleReset} style={styles.pill}>
          <Text style={styles.pillText}>Reset</Text>
        </Pressable>
      </ScrollView>

      <CodeEditor
        language={language}
        value={code}
        theme={theme}
        fontSize={fontSize}
        height={isFullscreen ? 560 : 380}
        onChange={handleCodeChange}
      />

      <View style={styles.statusBar}>
        <Text style={styles.statusText}>
          {language.toUpperCase()} · {lineCount} lines · {code.length} chars
        </Text>
        {Platform.OS === 'web' ? (
          <Text style={styles.statusText}>Ctrl+Enter Run · Ctrl+Shift+Enter Submit</Text>
        ) : null}
      </View>

      <View style={styles.actions}>
        <View style={styles.actionBtn}>
          <Button label="Run Code" variant="secondary" onPress={handleRun} loading={isExecuting} />
        </View>
        <View style={styles.actionBtn}>
          <Button label="Submit" onPress={handleSubmit} loading={isExecuting} />
        </View>
      </View>

      {!isFullscreen ? (
        <Card>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.toolbar}>
            {sampleTestCases.map((tc, idx) => (
              <Pressable
                key={tc.id}
                onPress={() => setSelectedCaseIdx(idx)}
                style={[styles.pill, selectedCaseIdx === idx && styles.pillActive]}
              >
                <Text style={[styles.pillText, selectedCaseIdx === idx && styles.pillTextActive]}>
                  Case {idx + 1}
                </Text>
              </Pressable>
            ))}
            <Pressable
              onPress={() => setSelectedCaseIdx(sampleTestCases.length)}
              style={[styles.pill, isCustomTab && styles.pillActive]}
            >
              <Text style={[styles.pillText, isCustomTab && styles.pillTextActive]}>
                Custom Input
              </Text>
            </Pressable>
          </ScrollView>

          {isCustomTab ? (
            <TextInput
              multiline
              value={customStdin}
              onChangeText={setCustomStdin}
              placeholder="Enter custom input..."
              placeholderTextColor={colors.textMuted}
              style={styles.stdinInput}
            />
          ) : activeSample ? (
            <View style={styles.caseGrid}>
              <View style={styles.caseBox}>
                <Text style={styles.caseLabel}>Input</Text>
                <Text style={styles.mono}>{activeSample.input}</Text>
              </View>
              <View style={styles.caseBox}>
                <Text style={styles.caseLabel}>Expected Output</Text>
                <Text style={styles.mono}>{activeSample.expectedOutput}</Text>
              </View>
            </View>
          ) : null}

          <View style={styles.outputHeader}>
            <Text style={styles.panelTitle}>Execution Result</Text>
            {sampleMatched !== null ? (
              <Text style={sampleMatched ? styles.passBadge : styles.failBadge}>
                {sampleMatched ? '✓ Sample Match' : '✕ Output Mismatch'}
              </Text>
            ) : null}
          </View>

          {sampleMatched === false && maxDiffLines > 0 ? (
            <View style={styles.diffContainer}>
              <Text style={styles.caseLabel}>Expected vs Actual Output Diff</Text>
              {Array.from({ length: maxDiffLines }, (_, lineIdx) => {
                const exp = expectedLines[lineIdx] ?? '';
                const act = actualLines[lineIdx] ?? '';
                const same = exp === act;
                return (
                  <View key={lineIdx} style={[styles.diffRow, !same && styles.diffRowMismatch]}>
                    <Text style={styles.diffColExp}>
                      {same ? `  ${exp}` : `+ ${exp}`}
                    </Text>
                    <Text style={same ? styles.diffColMatch : styles.diffColAct}>
                      {same ? `  ${act}` : `- ${act}`}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : null}

          {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}
          {outputText ? <Text style={styles.mono}>{outputText}</Text> : null}
          {!errorText && !outputText ? (
            <Text style={styles.muted}>
              {localStatus ?? 'Run or submit your code to see output and verdicts here.'}
            </Text>
          ) : null}
        </Card>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: spacing.sm,
  },
  toolbar: {
    gap: spacing.xs,
  },
  pill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  pillText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  pillTextActive: {
    color: '#0A0A0B',
    fontWeight: '700',
  },
  statusBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.sm,
  },
  statusText: {
    color: colors.textMuted,
    fontSize: 11,
    fontFamily: 'monospace',
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  actionBtn: {
    flex: 1,
  },
  panelTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  caseGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  caseBox: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: 4,
  },
  caseLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  outputHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  passBadge: {
    color: colors.success,
    fontSize: 12,
    fontWeight: '700',
  },
  failBadge: {
    color: colors.danger,
    fontSize: 12,
    fontWeight: '700',
  },
  diffContainer: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  diffRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  diffRowMismatch: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
  },
  diffColExp: {
    flex: 1,
    color: colors.success,
    fontFamily: 'monospace',
    fontSize: 12,
  },
  diffColMatch: {
    flex: 1,
    color: colors.textMuted,
    fontFamily: 'monospace',
    fontSize: 12,
  },
  diffColAct: {
    flex: 1,
    color: colors.danger,
    fontFamily: 'monospace',
    fontSize: 12,
  },
  stdinInput: {
    minHeight: 72,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
    color: colors.text,
    fontFamily: 'monospace',
    fontSize: 13,
    textAlignVertical: 'top',
  },
  mono: {
    color: colors.text,
    fontFamily: 'monospace',
    fontSize: 13,
  },
  errorText: {
    color: colors.danger,
    fontFamily: 'monospace',
    fontSize: 13,
  },
  muted: {
    color: colors.textMuted,
    fontSize: 13,
  },
});

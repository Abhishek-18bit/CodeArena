import { ApiClientError } from '@codearena/api-client';
import type { AssessmentAttemptData, AssessmentMcqPublic } from '@codearena/shared-types';
import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Card } from '../../src/components/ui/Card';
import { Input } from '../../src/components/ui/Input';
import { Screen } from '../../src/components/ui/Screen';
import { apiClient } from '../../src/lib/api';
import { colors, radius, spacing } from '../../src/theme/tokens';

function formatCountdown(deadlineIso: string): string {
  const remainingMs = Math.max(0, new Date(deadlineIso).getTime() - Date.now());
  const totalSec = Math.floor(remainingMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function CandidateAssessmentScreen() {
  const router = useRouter();
  const [assessmentId, setAssessmentId] = useState('');
  const [inviteToken, setInviteToken] = useState('');
  const [attempt, setAttempt] = useState<AssessmentAttemptData | null>(null);
  const [mcqs, setMcqs] = useState<AssessmentMcqPublic[]>([]);
  const [selectedMcqOption, setSelectedMcqOption] = useState<Record<string, number>>({});
  const [answeredMcqs, setAnsweredMcqs] = useState<Record<string, string>>({});
  const [problemIdInput, setProblemIdInput] = useState('');
  const [countdown, setCountdown] = useState('00:00');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!attempt || attempt.status !== 'IN_PROGRESS') return;
    setCountdown(formatCountdown(attempt.deadlineAt));
    const timer = setInterval(() => {
      setCountdown(formatCountdown(attempt.deadlineAt));
    }, 1000);

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
        void apiClient.integrity.logEvent(attempt.assessmentId, 'WINDOW_BLUR').catch(() => {});
      }
    });

    const onVisibility = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        void apiClient.integrity.logEvent(attempt.assessmentId, 'TAB_SWITCH').catch(() => {});
      }
    };
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
    }

    return () => {
      clearInterval(timer);
      sub.remove();
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
      }
    };
  }, [attempt]);

  async function handleStart() {
    setError(null);
    setLoading(true);
    try {
      const res = await apiClient.assessments.start(assessmentId.trim(), inviteToken.trim());
      setAttempt(res.data);
      const mcqRes = await apiClient.enterprise.listMcqs(res.data.assessmentId).catch(() => null);
      if (mcqRes) {
        setMcqs(mcqRes.data);
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to start assessment');
    } finally {
      setLoading(false);
    }
  }

  async function handleAnswerMcq(mcqId: string) {
    if (!attempt) return;
    const selectedIndex = selectedMcqOption[mcqId];
    if (selectedIndex === undefined) return;
    setError(null);
    try {
      const res = await apiClient.enterprise.answerMcq(attempt.assessmentId, {
        mcqId,
        selectedIndex,
      });
      setAnsweredMcqs((prev) => ({
        ...prev,
        [mcqId]: `Recorded (+${res.data.pointsAwarded} pts)`,
      }));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to submit MCQ answer');
    }
  }

  async function handleSubmit() {
    if (!attempt) return;
    setError(null);
    setLoading(true);
    try {
      const res = await apiClient.assessments.submit(attempt.assessmentId);
      setAttempt(res.data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to submit assessment');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen scroll>
      <Stack.Screen options={{ headerShown: true, title: 'Candidate Assessment' }} />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {!attempt ? (
        <Card>
          <Text style={styles.title}>Enter Your Assessment Invite</Text>
          <Input
            label="Assessment ID"
            placeholder="UUID from your invitation"
            value={assessmentId}
            onChangeText={setAssessmentId}
          />
          <Input
            label="Invite Token"
            placeholder="Paste your secure invite token"
            value={inviteToken}
            onChangeText={setInviteToken}
          />
          <Button
            label="Start Timed Assessment"
            onPress={handleStart}
            loading={loading}
            disabled={!assessmentId.trim() || !inviteToken.trim()}
          />
        </Card>
      ) : (
        <Card>
          <Text style={styles.title}>Assessment Attempt</Text>
          <Badge
            label={attempt.status}
            tone={attempt.status === 'IN_PROGRESS' ? 'warning' : 'success'}
          />
          {attempt.status === 'IN_PROGRESS' ? (
            <>
              <Text style={styles.timer}>Time Remaining: {countdown}</Text>
              <Input
                label="Open Assessment Problem (with Code Snapshot Recording)"
                placeholder="Paste Problem UUID"
                value={problemIdInput}
                onChangeText={setProblemIdInput}
              />
              <Button
                label="Open Coding IDE (Tracked)"
                variant="secondary"
                disabled={!problemIdInput.trim()}
                onPress={() =>
                  router.push({
                    pathname: '/editor/[problemId]',
                    params: {
                      problemId: problemIdInput.trim(),
                      assessmentId: attempt.assessmentId,
                    },
                  })
                }
              />
              <Button
                label="Browse Problem Library"
                variant="secondary"
                onPress={() => router.push('/(tabs)/problems')}
              />

              {mcqs.length > 0 ? (
                <View style={styles.mcqSection}>
                  <Text style={styles.mcqHeader}>Multiple Choice Questions ({mcqs.length})</Text>
                  {mcqs.map((mcq, idx) => (
                    <Card key={mcq.id}>
                      <Text style={styles.mcqQuestion}>
                        Q{idx + 1}. {mcq.question} ({mcq.points} pts)
                      </Text>
                      {mcq.options.map((opt, optIdx) => {
                        const chosen = selectedMcqOption[mcq.id] === optIdx;
                        return (
                          <Pressable
                            key={optIdx}
                            onPress={() =>
                              setSelectedMcqOption((prev) => ({ ...prev, [mcq.id]: optIdx }))
                            }
                            style={[styles.optionBtn, chosen && styles.optionBtnActive]}
                          >
                            <Text style={styles.optionText}>
                              {String.fromCharCode(65 + optIdx)}. {opt}
                            </Text>
                          </Pressable>
                        );
                      })}
                      {answeredMcqs[mcq.id] ? (
                        <Text style={styles.mcqSaved}>{answeredMcqs[mcq.id]}</Text>
                      ) : (
                        <Button
                          label="Submit Answer"
                          variant="secondary"
                          disabled={selectedMcqOption[mcq.id] === undefined}
                          onPress={() => void handleAnswerMcq(mcq.id)}
                        />
                      )}
                    </Card>
                  ))}
                </View>
              ) : null}

              <Button label="Submit Assessment" onPress={handleSubmit} loading={loading} />
            </>
          ) : (
            <Text style={styles.muted}>Final Score: {attempt.totalScore}</Text>
          )}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  timer: {
    color: colors.warning,
    fontSize: 22,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  mcqSection: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  mcqHeader: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  mcqQuestion: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  optionBtn: {
    padding: spacing.sm + 2,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionBtnActive: {
    borderColor: colors.primary,
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
  },
  optionText: {
    color: colors.text,
    fontSize: 13,
  },
  mcqSaved: {
    color: colors.success,
    fontSize: 13,
    fontWeight: '600',
  },
  muted: {
    color: colors.textMuted,
    fontSize: 15,
  },
  error: {
    color: colors.danger,
    fontSize: 14,
  },
});

import { ApiClientError } from '@codearena/api-client';
import type { PlagiarismMatch } from '@codearena/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Card } from '../../src/components/ui/Card';
import { Input } from '../../src/components/ui/Input';
import { Screen } from '../../src/components/ui/Screen';
import { apiClient } from '../../src/lib/api';
import { useAuthStore } from '../../src/stores/auth.store';
import { colors, spacing } from '../../src/theme/tokens';

declare const process: { env?: Record<string, string | undefined> } | undefined;
const API_BASE_URL = process?.env?.EXPO_PUBLIC_API_URL ?? 'http://localhost:5000';

export default function ClassroomDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = useAuthStore((state) => state.user);
  const router = useRouter();
  const queryClient = useQueryClient();

  const [assignmentTitle, setAssignmentTitle] = useState('');
  const [selectedProblemId, setSelectedProblemId] = useState('');
  const [announceTitle, setAnnounceTitle] = useState('');
  const [announceBody, setAnnounceBody] = useState('');
  const [similarityResults, setSimilarityResults] = useState<{
    title: string;
    matches: PlagiarismMatch[];
  } | null>(null);
  const [selectedDiffPair, setSelectedDiffPair] = useState<PlagiarismMatch | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: classroomRes } = useQuery({
    queryKey: ['classroom', id],
    queryFn: () => apiClient.classrooms.getById(id),
    enabled: Boolean(id),
  });

  const classroom = classroomRes?.data;
  const isOwner = Boolean(classroom && user && classroom.teacherId === user.id);

  const { data: problemsRes } = useQuery({
    queryKey: ['classroom-problem-picker'],
    queryFn: () => apiClient.problems.list({ limit: 20 }),
    enabled: isOwner,
  });

  const { data: gradebookRes } = useQuery({
    queryKey: ['classroom-gradebook', id],
    queryFn: () => apiClient.classrooms.gradebook(id),
    enabled: isOwner && Boolean(id),
  });

  const assignMutation = useMutation({
    mutationFn: () =>
      apiClient.classrooms.createAssignment(id, {
        problemId: selectedProblemId,
        title: assignmentTitle.trim(),
      }),
    onSuccess: () => {
      setAssignmentTitle('');
      setError(null);
      setNotice('Assignment posted');
      void queryClient.invalidateQueries({ queryKey: ['classroom', id] });
      void queryClient.invalidateQueries({ queryKey: ['classroom-gradebook', id] });
    },
    onError: (err) => {
      setError(err instanceof ApiClientError ? err.message : 'Unable to assign problem');
    },
  });

  const announceMutation = useMutation({
    mutationFn: () =>
      apiClient.classrooms.announce(id, {
        title: announceTitle.trim(),
        body: announceBody.trim(),
      }),
    onSuccess: (res) => {
      setAnnounceTitle('');
      setAnnounceBody('');
      setError(null);
      setNotice(`Announcement sent to ${res.data.notifiedCount} student(s)`);
    },
    onError: (err) => {
      setError(err instanceof ApiClientError ? err.message : 'Unable to send announcement');
    },
  });

  async function handleCheckSimilarity(problemId: string, title: string) {
    setError(null);
    try {
      const res = await apiClient.classrooms.similarity(id, problemId);
      setSimilarityResults({ title, matches: res.data });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Similarity check failed');
    }
  }

  const problems = problemsRes?.data.items ?? [];
  const gradebook = gradebookRes?.data ?? [];

  return (
    <Screen scroll>
      <Stack.Screen options={{ headerShown: true, title: classroom?.name ?? 'Classroom' }} />

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {notice ? <Text style={styles.success}>{notice}</Text> : null}

      {classroom ? (
        <>
          <Card>
            <View style={styles.row}>
              <Text style={styles.title}>{classroom.name}</Text>
              <Badge label={`Join Code: ${classroom.joinCode}`} tone="primary" />
            </View>
            {classroom.description ? <Text style={styles.muted}>{classroom.description}</Text> : null}
            <Text style={styles.muted}>
              Teacher: {classroom.teacherName} · {classroom.studentCount} students
            </Text>
          </Card>

          <Card>
            <Text style={styles.sectionTitle}>Assignments ({classroom.assignments.length})</Text>
            {classroom.assignments.length === 0 ? (
              <Text style={styles.muted}>No assignments posted yet.</Text>
            ) : (
              classroom.assignments.map((a) => (
                <View key={a.id} style={styles.assignmentRow}>
                  <Pressable
                    style={{ flex: 1 }}
                    onPress={() =>
                      router.push({ pathname: '/editor/[problemId]', params: { problemId: a.problemId } })
                    }
                  >
                    <Text style={styles.itemTitle}>{a.title}</Text>
                    <Text style={styles.muted}>
                      {a.problemTitle} · {a.points} pts
                    </Text>
                  </Pressable>
                  <View style={styles.rowActions}>
                    <Badge label={a.difficulty} />
                    {isOwner ? (
                      <Pressable onPress={() => void handleCheckSimilarity(a.problemId, a.title)}>
                        <Text style={styles.link}>Similarity</Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              ))
            )}
          </Card>

          {similarityResults ? (
            <Card>
              <Text style={styles.sectionTitle}>
                Similarity Report: {similarityResults.title}
              </Text>
              {similarityResults.matches.length === 0 ? (
                <Text style={styles.muted}>No high-similarity pairs (&gt;= 70%) detected.</Text>
              ) : (
                similarityResults.matches.map((m) => (
                  <View key={`${m.studentAId}-${m.studentBId}`} style={styles.diffBlock}>
                    <View style={styles.row}>
                      <Text style={styles.itemTitle}>
                        {m.studentAName} ↔ {m.studentBName}
                      </Text>
                      <View style={styles.rowActions}>
                        <Badge label={`${m.similarityPercent}% match`} tone="warning" />
                        <Pressable
                          onPress={() =>
                            setSelectedDiffPair((cur) =>
                              cur?.studentAId === m.studentAId && cur?.studentBId === m.studentBId
                                ? null
                                : m,
                            )
                          }
                        >
                          <Text style={styles.link}>
                            {selectedDiffPair?.studentAId === m.studentAId &&
                            selectedDiffPair?.studentBId === m.studentBId
                              ? 'Hide Diff'
                              : 'Inspect Diff'}
                          </Text>
                        </Pressable>
                      </View>
                    </View>

                    {selectedDiffPair?.studentAId === m.studentAId &&
                    selectedDiffPair?.studentBId === m.studentBId &&
                    m.sourceCodeA &&
                    m.sourceCodeB ? (
                      <View style={styles.diffColumns}>
                        <View style={styles.diffPane}>
                          <Text style={styles.muted}>{m.studentAName}</Text>
                          {m.sourceCodeA.split('\n').map((line, i) => {
                            const norm = line.replace(/\s+/g, ' ').trim();
                            const bLines = new Set(
                              m.sourceCodeB!.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()),
                            );
                            const matched = norm.length > 3 && bLines.has(norm);
                            return (
                              <Text
                                key={i}
                                style={[styles.diffCodeLine, matched && styles.diffLineMatch]}
                              >
                                {`${String(i + 1).padStart(2, ' ')} | ${line}`}
                              </Text>
                            );
                          })}
                        </View>
                        <View style={styles.diffPane}>
                          <Text style={styles.muted}>{m.studentBName}</Text>
                          {m.sourceCodeB.split('\n').map((line, i) => {
                            const norm = line.replace(/\s+/g, ' ').trim();
                            const aLines = new Set(
                              m.sourceCodeA!.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()),
                            );
                            const matched = norm.length > 3 && aLines.has(norm);
                            return (
                              <Text
                                key={i}
                                style={[styles.diffCodeLine, matched && styles.diffLineMatch]}
                              >
                                {`${String(i + 1).padStart(2, ' ')} | ${line}`}
                              </Text>
                            );
                          })}
                        </View>
                      </View>
                    ) : null}
                  </View>
                ))
              )}
            </Card>
          ) : null}

          {isOwner ? (
            <>
              <Card>
                <Text style={styles.sectionTitle}>Post Announcement (Teacher)</Text>
                <Input
                  label="Title"
                  placeholder="Quiz tomorrow at 5 PM"
                  value={announceTitle}
                  onChangeText={setAnnounceTitle}
                />
                <Input
                  label="Message"
                  placeholder="Please review Binary Search & Trees."
                  multiline
                  value={announceBody}
                  onChangeText={setAnnounceBody}
                />
                <Button
                  label="Notify Students"
                  onPress={() => announceMutation.mutate()}
                  loading={announceMutation.isPending}
                  disabled={announceTitle.trim().length < 2 || announceBody.trim().length < 2}
                />
              </Card>

              <Card>
                <Text style={styles.sectionTitle}>Assign Problem (Teacher)</Text>
                <Input
                  label="Assignment Title"
                  placeholder="Week 1: Arrays & Hashing"
                  value={assignmentTitle}
                  onChangeText={setAssignmentTitle}
                />
                <Text style={styles.muted}>Select Problem:</Text>
                <View style={styles.picker}>
                  {problems.map((p) => (
                    <Pressable
                      key={p.id}
                      onPress={() => setSelectedProblemId(p.id)}
                      style={[
                        styles.pickChip,
                        selectedProblemId === p.id && styles.pickChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.pickText,
                          selectedProblemId === p.id && styles.pickTextActive,
                        ]}
                      >
                        {p.title}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Button
                  label="Post Assignment"
                  onPress={() => assignMutation.mutate()}
                  loading={assignMutation.isPending}
                  disabled={!selectedProblemId || assignmentTitle.trim().length < 2}
                />
              </Card>

              <Card>
                <View style={styles.row}>
                  <Text style={styles.sectionTitle}>Student Gradebook</Text>
                  <Pressable
                    onPress={() =>
                      void Linking.openURL(
                        `${API_BASE_URL.replace(/\/$/, '')}/api/v1/classrooms/${id}/gradebook?format=csv`,
                      )
                    }
                  >
                    <Text style={styles.link}>Export CSV</Text>
                  </Pressable>
                </View>
                {gradebook.length === 0 ? (
                  <Text style={styles.muted}>No students enrolled yet.</Text>
                ) : (
                  gradebook.map((row) => (
                    <View key={row.studentId} style={styles.row}>
                      <Text style={styles.itemTitle}>{row.studentName}</Text>
                      <Text style={styles.muted}>
                        {row.solvedAssignments}/{row.totalAssignments} solved · {row.totalPoints} pts
                      </Text>
                    </View>
                  ))
                )}
              </Card>
            </>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
    flex: 1,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  assignmentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    gap: spacing.sm,
  },
  itemTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  muted: {
    color: colors.textMuted,
    fontSize: 13,
  },
  link: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  error: {
    color: colors.danger,
    fontSize: 14,
  },
  success: {
    color: colors.success,
    fontSize: 14,
    fontWeight: '600',
  },
  picker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  pickChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pickChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  pickText: {
    color: colors.text,
    fontSize: 12,
  },
  pickTextActive: {
    color: '#0A0A0B',
    fontWeight: '700',
  },
  diffBlock: {
    gap: 8,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  diffColumns: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  diffPane: {
    flex: 1,
    backgroundColor: '#050811',
    borderRadius: 8,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 2,
  },
  diffCodeLine: {
    color: colors.text,
    fontFamily: 'monospace',
    fontSize: 11,
  },
  diffLineMatch: {
    backgroundColor: 'rgba(245, 158, 11, 0.22)',
    color: colors.warning,
  },
});

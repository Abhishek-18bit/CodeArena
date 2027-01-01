import { ApiClientError } from '@codearena/api-client';
import {
  ClassroomJoinRequestStatus,
  Difficulty,
  RoleName,
  type ClassroomNote,
  type ClassroomRosterMember,
  type PlagiarismMatch,
} from '@codearena/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  NoteAttachmentComposer,
  NoteAttachmentList,
  type QueuedNoteFile,
  uploadQueuedNoteFiles,
} from '../../src/components/classrooms/NoteAttachmentsPanel';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Card } from '../../src/components/ui/Card';
import { Input } from '../../src/components/ui/Input';
import { MarkdownText } from '../../src/components/ui/MarkdownText';
import { Screen } from '../../src/components/ui/Screen';
import { apiClient } from '../../src/lib/api';
import { useAuthStore } from '../../src/stores/auth.store';
import { colors, spacing } from '../../src/theme/tokens';

declare const process: { env: Record<string, string | undefined> };
const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:5000').replace(
  /\/$/,
  '',
);

type DetailTab = 'assignments' | 'announcements' | 'notes' | 'roster';

const DIFF_FILTERS: Array<{ label: string; value: Difficulty | '' }> = [
  { label: 'All', value: '' },
  { label: 'Easy', value: Difficulty.EASY },
  { label: 'Medium', value: Difficulty.MEDIUM },
  { label: 'Hard', value: Difficulty.HARD },
];

function difficultyTone(diff: Difficulty): 'success' | 'warning' | 'danger' {
  if (diff === Difficulty.EASY) return 'success';
  if (diff === Difficulty.MEDIUM) return 'warning';
  return 'danger';
}

function formatDueDate(iso: string | null): { text: string; overdue: boolean } | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return {
    text: `Due ${d.toISOString().slice(0, 10)}`,
    overdue: d.getTime() < Date.now(),
  };
}

function parseDueDateIso(raw: string): string | undefined | null {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const dt = new Date(`${trimmed}T23:59:59.000Z`);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toISOString();
}

export default function ClassroomDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const router = useRouter();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<DetailTab>('assignments');

  // Classroom settings state
  const [sectionDraft, setSectionDraft] = useState('');
  const [confirmRegen, setConfirmRegen] = useState(false);

  // Roster inline edit / remove state
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [editRoll, setEditRoll] = useState('');
  const [editSection, setEditSection] = useState('');
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  // Assignment builder state
  const [assignmentTitle, setAssignmentTitle] = useState('');
  const [assignmentPoints, setAssignmentPoints] = useState('100');
  const [assignmentDueDate, setAssignmentDueDate] = useState('');
  const [selectedProblemId, setSelectedProblemId] = useState('');
  const [selectedProblemLabel, setSelectedProblemLabel] = useState('');
  const [problemSearch, setProblemSearch] = useState('');
  const [problemDifficulty, setProblemDifficulty] = useState<Difficulty | ''>('');
  const [problemPage, setProblemPage] = useState(1);

  // Announcements state
  const [announceTitle, setAnnounceTitle] = useState('');
  const [announceBody, setAnnounceBody] = useState('');
  const [announcePinned, setAnnouncePinned] = useState(false);

  // Notes state
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteTags, setNoteTags] = useState('');
  const [queuedFiles, setQueuedFiles] = useState<QueuedNoteFile[]>([]);
  const [storageBanner, setStorageBanner] = useState<string | null>(null);
  const [isUploadingFiles, setIsUploadingFiles] = useState(false);

  // Similarity & feedback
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
  const isOwner = Boolean(
    classroom &&
      user &&
      (classroom.teacherId === user.id || user.roles.includes(RoleName.PLATFORM_ADMIN)),
  );
  const isPending = classroom?.myMembershipStatus === ClassroomJoinRequestStatus.PENDING;

  useEffect(() => {
    if (classroom) {
      setSectionDraft(classroom.section ?? '');
    }
  }, [classroom?.id, classroom?.section]);

  const { data: problemsRes, isFetching: problemsLoading } = useQuery({
    queryKey: ['classroom-problem-picker', problemPage, problemSearch, problemDifficulty],
    queryFn: () =>
      apiClient.problems.list({
        page: problemPage,
        limit: 12,
        search: problemSearch.trim() || undefined,
        difficulty: problemDifficulty || undefined,
      }),
    enabled: isOwner && activeTab === 'assignments',
  });

  const { data: gradebookRes } = useQuery({
    queryKey: ['classroom-gradebook', id],
    queryFn: () => apiClient.classrooms.gradebook(id),
    enabled: isOwner && Boolean(id),
  });

  const invalidateClassroom = () => {
    void queryClient.invalidateQueries({ queryKey: ['classroom', id] });
    void queryClient.invalidateQueries({ queryKey: ['classroom-gradebook', id] });
    void queryClient.invalidateQueries({ queryKey: ['classrooms'] });
  };

  const updateClassroomMutation = useMutation({
    mutationFn: (payload: {
      section?: string;
      isJoinLocked?: boolean;
      requiresApproval?: boolean;
    }) => apiClient.classrooms.update(id, payload),
    onSuccess: () => {
      setError(null);
      setNotice('Classroom settings updated');
      invalidateClassroom();
    },
    onError: (err) => {
      setError(err instanceof ApiClientError ? err.message : 'Unable to update classroom');
    },
  });

  const regenCodeMutation = useMutation({
    mutationFn: () => apiClient.classrooms.regenerateJoinCode(id),
    onSuccess: (res) => {
      setConfirmRegen(false);
      setError(null);
      setNotice(`Join code rotated to ${res.data.joinCode}`);
      invalidateClassroom();
    },
    onError: (err) => {
      setError(err instanceof ApiClientError ? err.message : 'Unable to regenerate join code');
    },
  });

  const reviewMemberMutation = useMutation({
    mutationFn: ({
      studentId,
      decision,
    }: {
      studentId: string;
      decision: 'APPROVED' | 'REJECTED' | 'REMOVED';
    }) => apiClient.classrooms.reviewMember(id, studentId, decision),
    onSuccess: (_res, vars) => {
      setError(null);
      setNotice(`Membership ${vars.decision.toLowerCase()}`);
      invalidateClassroom();
    },
    onError: (err) => {
      setError(err instanceof ApiClientError ? err.message : 'Unable to review request');
    },
  });

  const updateMemberMutation = useMutation({
    mutationFn: ({
      studentId,
      rollNumber,
      section,
    }: {
      studentId: string;
      rollNumber: string;
      section: string;
    }) => apiClient.classrooms.updateMember(id, studentId, { rollNumber, section }),
    onSuccess: () => {
      setEditingStudentId(null);
      setError(null);
      setNotice('Student roster details saved');
      invalidateClassroom();
    },
    onError: (err) => {
      setError(err instanceof ApiClientError ? err.message : 'Unable to update student');
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: (studentId: string) => apiClient.classrooms.removeMember(id, studentId),
    onSuccess: () => {
      setConfirmRemoveId(null);
      setError(null);
      setNotice('Student removed from classroom');
      invalidateClassroom();
    },
    onError: (err) => {
      setError(err instanceof ApiClientError ? err.message : 'Unable to remove student');
    },
  });

  const assignMutation = useMutation({
    mutationFn: () => {
      const parsedDue = parseDueDateIso(assignmentDueDate);
      if (parsedDue === null) {
        throw new Error('Due date must be in YYYY-MM-DD format');
      }
      const pts = Math.max(1, Math.min(1000, Math.round(Number(assignmentPoints) || 100)));
      return apiClient.classrooms.createAssignment(id, {
        problemId: selectedProblemId,
        title: assignmentTitle.trim(),
        points: pts,
        ...(parsedDue ? { dueAt: parsedDue } : {}),
      });
    },
    onSuccess: () => {
      setAssignmentTitle('');
      setAssignmentPoints('100');
      setAssignmentDueDate('');
      setError(null);
      setNotice('Assignment posted');
      invalidateClassroom();
    },
    onError: (err) => {
      setNotice(null);
      setError(
        err instanceof ApiClientError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to assign problem',
      );
    },
  });

  const announceMutation = useMutation({
    mutationFn: () =>
      apiClient.classrooms.announce(id, {
        title: announceTitle.trim(),
        bodyMarkdown: announceBody.trim(),
        isPinned: announcePinned,
      }),
    onSuccess: (res) => {
      setAnnounceTitle('');
      setAnnounceBody('');
      setAnnouncePinned(false);
      setError(null);
      setNotice(`Announcement saved & sent to ${res.data.notifiedCount} approved student(s)`);
      invalidateClassroom();
    },
    onError: (err) => {
      setError(err instanceof ApiClientError ? err.message : 'Unable to post announcement');
    },
  });

  const pinAnnouncementMutation = useMutation({
    mutationFn: ({ announcementId, isPinned }: { announcementId: string; isPinned: boolean }) =>
      apiClient.classrooms.pinAnnouncement(id, announcementId, isPinned),
    onSuccess: () => {
      setError(null);
      invalidateClassroom();
    },
    onError: (err) => {
      setError(err instanceof ApiClientError ? err.message : 'Unable to update pin state');
    },
  });

  const deleteAnnouncementMutation = useMutation({
    mutationFn: (announcementId: string) =>
      apiClient.classrooms.deleteAnnouncement(id, announcementId),
    onSuccess: () => {
      setError(null);
      setNotice('Announcement deleted');
      invalidateClassroom();
    },
    onError: (err) => {
      setError(err instanceof ApiClientError ? err.message : 'Unable to delete announcement');
    },
  });

  const saveNoteMutation = useMutation({
    mutationFn: async () => {
      const tags = noteTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const saved = editingNoteId
        ? await apiClient.classrooms.updateNote(id, editingNoteId, {
            title: noteTitle.trim(),
            contentMarkdown: noteContent.trim(),
            tagIds: tags,
          })
        : await apiClient.classrooms.createNote(id, {
            title: noteTitle.trim(),
            contentMarkdown: noteContent.trim(),
            tagIds: tags,
          });
      return { note: saved.data, wasEdit: Boolean(editingNoteId) };
    },
    onSuccess: async ({ note, wasEdit }) => {
      setError(null);
      const pendingUploads = queuedFiles.filter((q) => q.status !== 'done');
      if (pendingUploads.length > 0) {
        setIsUploadingFiles(true);
        const result = await uploadQueuedNoteFiles(id, note.id, pendingUploads, (localId, patch) => {
          setQueuedFiles((prev) =>
            prev.map((item) => (item.localId === localId ? { ...item, ...patch } : item)),
          );
        });
        setIsUploadingFiles(false);

        if (result.unconfigured) {
          setStorageBanner(
            'Cloud file storage (S3/R2) is not configured yet on the server. Your note was saved without attachments.',
          );
        }

        if (result.failed.length > 0) {
          setEditingNoteId(note.id);
          setQueuedFiles(result.failed);
          setNotice(
            `${wasEdit ? 'Class note updated' : 'Class note published'} (${result.uploaded} uploaded, ${result.failed.length} failed — retry below).`,
          );
          invalidateClassroom();
          return;
        }
      }

      setEditingNoteId(null);
      setNoteTitle('');
      setNoteContent('');
      setNoteTags('');
      setQueuedFiles([]);
      setStorageBanner(null);
      setNotice(wasEdit ? 'Class note updated' : 'Class note published');
      invalidateClassroom();
    },
    onError: (err) => {
      setError(err instanceof ApiClientError ? err.message : 'Unable to save note');
    },
  });

  const deleteNoteMutation = useMutation({
    mutationFn: (noteId: string) => apiClient.classrooms.deleteNote(id, noteId),
    onSuccess: () => {
      setError(null);
      setNotice('Class note deleted');
      invalidateClassroom();
    },
    onError: (err) => {
      setError(err instanceof ApiClientError ? err.message : 'Unable to delete note');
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

  async function handleExportCsv() {
    setError(null);
    const url = `${API_BASE_URL}/api/v1/classrooms/${id}/gradebook?format=csv`;
    try {
      if (Platform.OS === 'web' && typeof document !== 'undefined' && typeof fetch !== 'undefined') {
        const res = await fetch(url, {
          headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
        });
        if (!res.ok) throw new Error(`Export failed (HTTP ${res.status})`);
        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = `classroom-${id}-gradebook.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(objectUrl);
        setNotice('Gradebook CSV downloaded');
      } else {
        setNotice(`CSV endpoint: ${url}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export CSV');
    }
  }

  function startEditMember(member: ClassroomRosterMember) {
    setEditingStudentId(member.studentId);
    setEditRoll(member.rollNumber);
    setEditSection(member.section);
    setConfirmRemoveId(null);
  }

  function startEditNote(note: ClassroomNote) {
    setEditingNoteId(note.id);
    setNoteTitle(note.title);
    setNoteContent(note.contentMarkdown);
    setNoteTags(note.tagIds.join(', '));
    setQueuedFiles([]);
    setStorageBanner(null);
  }

  const problems = problemsRes?.data.items ?? [];
  const totalProblems = problemsRes?.data.pagination.total ?? 0;
  const totalPages = problemsRes?.data.pagination.totalPages ?? 1;
  const gradebook = gradebookRes?.data ?? [];
  const roster = classroom?.roster ?? [];
  const pendingRequests = classroom?.pendingRequests ?? [];
  const announcements = classroom?.announcements ?? [];
  const notes = classroom?.notes ?? [];

  const tabs: Array<{ key: DetailTab; label: string }> = [
    { key: 'assignments', label: `Assignments (${classroom?.assignments.length ?? 0})` },
    { key: 'announcements', label: `Announcements (${announcements.length})` },
    { key: 'notes', label: `Notes (${notes.length})` },
    ...(isOwner
      ? [
          {
            key: 'roster' as DetailTab,
            label:
              pendingRequests.length > 0
                ? `Roster · ${pendingRequests.length} Pending`
                : `Roster (${roster.length})`,
          },
        ]
      : []),
  ];

  return (
    <Screen scroll>
      <Stack.Screen options={{ headerShown: true, title: classroom?.name ?? 'Classroom' }} />

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {notice ? <Text style={styles.success}>{notice}</Text> : null}

      {classroom ? (
        <>
          <Card>
            <View style={styles.row}>
              <View style={styles.titleWrap}>
                <Text style={styles.title}>{classroom.name}</Text>
                {classroom.section ? (
                  <Badge label={classroom.section} tone="neutral" size="sm" />
                ) : null}
              </View>
              <View style={styles.rowActions}>
                {isPending ? (
                  <Badge label="Pending Teacher Approval" tone="warning" size="sm" />
                ) : (
                  <>
                    {classroom.requiresApproval ? (
                      <Badge label="Approval Gate" tone="info" size="sm" />
                    ) : null}
                    <Badge
                      label={classroom.isJoinLocked ? 'Enrollment Locked' : 'Enrollment Open'}
                      tone={classroom.isJoinLocked ? 'warning' : 'success'}
                      size="sm"
                    />
                    {classroom.joinCode ? (
                      <Badge label={`Join Code: ${classroom.joinCode}`} tone="primary" size="sm" />
                    ) : null}
                  </>
                )}
              </View>
            </View>
            {classroom.description ? <Text style={styles.muted}>{classroom.description}</Text> : null}
            <Text style={styles.muted}>
              Teacher: {classroom.teacherName} · {classroom.studentCount} approved students ·{' '}
              {classroom.assignments.length} assignments
            </Text>
          </Card>

          {isPending ? (
            <Card>
              <Text style={styles.sectionTitle}>Waiting for Approval</Text>
              <Text style={styles.muted}>
                Your join request has been submitted to {classroom.teacherName}. Once approved,
                assignments, announcements, and class notes will unlock here automatically.
              </Text>
            </Card>
          ) : (
            <>
              {/* Compact Tab Strip */}
              <View style={styles.tabBar}>
                {tabs.map((tab) => {
                  const active = activeTab === tab.key;
                  return (
                    <Pressable
                      key={tab.key}
                      onPress={() => setActiveTab(tab.key)}
                      style={[styles.tabBtn, active && styles.tabBtnActive]}
                    >
                      <Text style={[styles.tabText, active && styles.tabTextActive]}>
                        {tab.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {activeTab === 'assignments' ? (
                <>
                  <Card>
                    <Text style={styles.sectionTitle}>
                      Assignments ({classroom.assignments.length})
                    </Text>
                    {classroom.assignments.length === 0 ? (
                      <Text style={styles.muted}>No assignments posted yet.</Text>
                    ) : (
                      classroom.assignments.map((a) => {
                        const due = formatDueDate(a.dueAt);
                        return (
                          <View key={a.id} style={styles.assignmentRow}>
                            <Pressable
                              style={{ flex: 1 }}
                              onPress={() =>
                                router.push({
                                  pathname: '/editor/[problemId]',
                                  params: { problemId: a.problemId },
                                })
                              }
                            >
                              <Text style={styles.itemTitle}>{a.title}</Text>
                              <View style={styles.metaRow}>
                                <Text style={styles.muted}>
                                  {a.problemTitle} · {a.points} pts
                                </Text>
                                {due ? (
                                  <Text style={[styles.muted, due.overdue && styles.overdueText]}>
                                    · {due.text}
                                    {due.overdue ? ' (Past due)' : ''}
                                  </Text>
                                ) : null}
                              </View>
                            </Pressable>
                            <View style={styles.rowActions}>
                              <Badge
                                label={a.difficulty}
                                tone={difficultyTone(a.difficulty)}
                                size="sm"
                              />
                              {isOwner ? (
                                <Pressable
                                  onPress={() => void handleCheckSimilarity(a.problemId, a.title)}
                                >
                                  <Text style={styles.link}>Similarity</Text>
                                </Pressable>
                              ) : null}
                            </View>
                          </View>
                        );
                      })
                    )}
                  </Card>

                  {similarityResults ? (
                    <Card>
                      <Text style={styles.sectionTitle}>
                        Similarity Report: {similarityResults.title}
                      </Text>
                      {similarityResults.matches.length === 0 ? (
                        <Text style={styles.muted}>
                          No high-similarity pairs (&gt;= 70%) detected.
                        </Text>
                      ) : (
                        similarityResults.matches.map((m) => (
                          <View key={`${m.studentAId}-${m.studentBId}`} style={styles.diffBlock}>
                            <View style={styles.row}>
                              <Text style={styles.itemTitle}>
                                {m.studentAName} ↔ {m.studentBName}
                              </Text>
                              <View style={styles.rowActions}>
                                <Badge
                                  label={`${m.similarityPercent}% match`}
                                  tone="warning"
                                  size="sm"
                                />
                                <Pressable
                                  onPress={() =>
                                    setSelectedDiffPair((cur) =>
                                      cur?.studentAId === m.studentAId &&
                                      cur?.studentBId === m.studentBId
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
                                      m.sourceCodeB!
                                        .split('\n')
                                        .map((l) => l.replace(/\s+/g, ' ').trim()),
                                    );
                                    const matched = norm.length > 3 && bLines.has(norm);
                                    return (
                                      <Text
                                        key={i}
                                        style={[
                                          styles.diffCodeLine,
                                          matched && styles.diffLineMatch,
                                        ]}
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
                                      m.sourceCodeA!
                                        .split('\n')
                                        .map((l) => l.replace(/\s+/g, ' ').trim()),
                                    );
                                    const matched = norm.length > 3 && aLines.has(norm);
                                    return (
                                      <Text
                                        key={i}
                                        style={[
                                          styles.diffCodeLine,
                                          matched && styles.diffLineMatch,
                                        ]}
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
                    <Card>
                      <Text style={styles.sectionTitle}>Assign Problem (Teacher)</Text>
                      <Input
                        label="Assignment Title"
                        placeholder="Week 1: Arrays & Hashing"
                        value={assignmentTitle}
                        onChangeText={setAssignmentTitle}
                      />
                      <View style={styles.splitRow}>
                        <View style={styles.splitCol}>
                          <Input
                            label="Points (1–1000)"
                            placeholder="100"
                            keyboardType="numeric"
                            value={assignmentPoints}
                            onChangeText={setAssignmentPoints}
                          />
                        </View>
                        <View style={styles.splitCol}>
                          <Input
                            label="Due Date (optional, YYYY-MM-DD)"
                            placeholder="2027-01-15"
                            value={assignmentDueDate}
                            onChangeText={setAssignmentDueDate}
                          />
                        </View>
                      </View>
                      <Text style={styles.muted}>
                        Search Problems ({totalProblems} available)
                        {selectedProblemLabel ? ` · Selected: ${selectedProblemLabel}` : ''}
                      </Text>
                      <Input
                        label=""
                        placeholder="Search by title or slug (e.g. graph, coin, two-sum)..."
                        value={problemSearch}
                        onChangeText={(txt) => {
                          setProblemSearch(txt);
                          setProblemPage(1);
                        }}
                      />
                      <View style={styles.diffFilterRow}>
                        {DIFF_FILTERS.map((opt) => (
                          <Pressable
                            key={opt.label}
                            onPress={() => {
                              setProblemDifficulty(opt.value);
                              setProblemPage(1);
                            }}
                            style={[
                              styles.diffChip,
                              problemDifficulty === opt.value && styles.diffChipActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.pickText,
                                problemDifficulty === opt.value && styles.pickTextActive,
                              ]}
                            >
                              {opt.label}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                      <View style={styles.picker}>
                        {problems.length === 0 ? (
                          <Text style={styles.muted}>
                            {problemsLoading
                              ? 'Loading problems...'
                              : 'No matching problems found.'}
                          </Text>
                        ) : (
                          problems.map((p) => (
                            <Pressable
                              key={p.id}
                              onPress={() => {
                                setSelectedProblemId(p.id);
                                setSelectedProblemLabel(p.title);
                                if (!assignmentTitle.trim()) setAssignmentTitle(p.title);
                              }}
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
                          ))
                        )}
                      </View>
                      <View style={styles.paginationRow}>
                        <Text style={styles.muted}>
                          Page {problemPage} of {totalPages}
                        </Text>
                        <View style={styles.rowActions}>
                          <Button
                            label="Prev"
                            size="sm"
                            variant="secondary"
                            disabled={problemPage <= 1}
                            onPress={() => setProblemPage((p) => Math.max(1, p - 1))}
                          />
                          <Button
                            label="Next"
                            size="sm"
                            variant="secondary"
                            disabled={problemPage >= totalPages}
                            onPress={() => setProblemPage((p) => Math.min(totalPages, p + 1))}
                          />
                        </View>
                      </View>
                      <Button
                        label="Post Assignment"
                        onPress={() => assignMutation.mutate()}
                        loading={assignMutation.isPending}
                        disabled={!selectedProblemId || assignmentTitle.trim().length < 2}
                      />
                    </Card>
                  ) : null}
                </>
              ) : null}

              {activeTab === 'announcements' ? (
                <>
                  {isOwner ? (
                    <Card>
                      <Text style={styles.sectionTitle}>Post Announcement (Teacher)</Text>
                      <Input
                        label="Title"
                        placeholder="Quiz tomorrow at 5 PM"
                        value={announceTitle}
                        onChangeText={setAnnounceTitle}
                      />
                      <Input
                        label="Message (Markdown supported)"
                        placeholder="Review `Binary Search` & `Trees` before tomorrow's lab."
                        multiline
                        value={announceBody}
                        onChangeText={setAnnounceBody}
                      />
                      <Pressable
                        onPress={() => setAnnouncePinned((p) => !p)}
                        style={styles.toggleRow}
                      >
                        <Badge
                          label={announcePinned ? 'PINNED' : 'NORMAL'}
                          tone={announcePinned ? 'warning' : 'neutral'}
                          size="sm"
                        />
                        <Text style={styles.muted}>Pin announcement to the top of the board</Text>
                      </Pressable>
                      <Button
                        label="Publish & Notify Approved Students"
                        onPress={() => announceMutation.mutate()}
                        loading={announceMutation.isPending}
                        disabled={announceTitle.trim().length < 2 || announceBody.trim().length < 2}
                      />
                    </Card>
                  ) : null}

                  {announcements.length === 0 ? (
                    <Card>
                      <Text style={styles.muted}>No announcements posted yet.</Text>
                    </Card>
                  ) : (
                    announcements.map((ann) => (
                      <Card key={ann.id}>
                        <View style={styles.row}>
                          <View style={styles.titleWrap}>
                            {ann.isPinned ? <Badge label="Pinned" tone="warning" size="sm" /> : null}
                            <Text style={styles.sectionTitle}>{ann.title}</Text>
                          </View>
                          {isOwner ? (
                            <View style={styles.rowActions}>
                              <Pressable
                                onPress={() =>
                                  pinAnnouncementMutation.mutate({
                                    announcementId: ann.id,
                                    isPinned: !ann.isPinned,
                                  })
                                }
                              >
                                <Text style={styles.link}>{ann.isPinned ? 'Unpin' : 'Pin'}</Text>
                              </Pressable>
                              <Pressable
                                onPress={() => deleteAnnouncementMutation.mutate(ann.id)}
                              >
                                <Text style={styles.dangerLink}>Delete</Text>
                              </Pressable>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.muted}>
                          {ann.authorName} · {new Date(ann.createdAt).toISOString().slice(0, 10)}
                        </Text>
                        <MarkdownText content={ann.bodyMarkdown} />
                      </Card>
                    ))
                  )}
                </>
              ) : null}

              {activeTab === 'notes' ? (
                <>
                  {isOwner ? (
                    <Card>
                      <Text style={styles.sectionTitle}>
                        {editingNoteId ? 'Edit Class Note' : 'New Class Note (Teacher)'}
                      </Text>
                      <Input
                        label="Title"
                        placeholder="Lecture 4: Monotonic Stack Patterns"
                        value={noteTitle}
                        onChangeText={setNoteTitle}
                      />
                      <Input
                        label="Content (Markdown & code blocks supported)"
                        placeholder="Use a stack to track indices..."
                        multiline
                        value={noteContent}
                        onChangeText={setNoteContent}
                      />
                      <Input
                        label="Tags (comma-separated, optional)"
                        placeholder="stacks, arrays, exam-prep"
                        value={noteTags}
                        onChangeText={setNoteTags}
                      />
                      <NoteAttachmentComposer
                        queuedFiles={queuedFiles}
                        disabled={saveNoteMutation.isPending || isUploadingFiles}
                        storageBanner={storageBanner}
                        onAddFiles={(added) => setQueuedFiles((prev) => [...prev, ...added])}
                        onRemoveFile={(localId) =>
                          setQueuedFiles((prev) => prev.filter((item) => item.localId !== localId))
                        }
                        onValidationError={(msg) => {
                          if (msg) setError(msg);
                        }}
                      />
                      <View style={styles.rowActions}>
                        <Button
                          label={
                            isUploadingFiles
                              ? 'Uploading files...'
                              : editingNoteId
                                ? 'Save Changes'
                                : 'Publish Note'
                          }
                          onPress={() => saveNoteMutation.mutate()}
                          loading={saveNoteMutation.isPending || isUploadingFiles}
                          disabled={noteTitle.trim().length < 2 || noteContent.trim().length < 1}
                        />
                        {editingNoteId ? (
                          <Button
                            label="Cancel"
                            variant="secondary"
                            disabled={isUploadingFiles}
                            onPress={() => {
                              setEditingNoteId(null);
                              setNoteTitle('');
                              setNoteContent('');
                              setNoteTags('');
                              setQueuedFiles([]);
                              setStorageBanner(null);
                            }}
                          />
                        ) : null}
                      </View>
                    </Card>
                  ) : null}

                  {notes.length === 0 ? (
                    <Card>
                      <Text style={styles.muted}>No class notes published yet.</Text>
                    </Card>
                  ) : (
                    notes.map((n) => (
                      <Card key={n.id}>
                        <View style={styles.row}>
                          <Text style={styles.sectionTitle}>{n.title}</Text>
                          {isOwner ? (
                            <View style={styles.rowActions}>
                              <Pressable onPress={() => startEditNote(n)}>
                                <Text style={styles.link}>Edit</Text>
                              </Pressable>
                              <Pressable onPress={() => deleteNoteMutation.mutate(n.id)}>
                                <Text style={styles.dangerLink}>Delete</Text>
                              </Pressable>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.muted}>
                          Updated {new Date(n.updatedAt).toISOString().slice(0, 10)} by{' '}
                          {n.authorName}
                        </Text>
                        {n.tagIds.length > 0 ? (
                          <View style={styles.metaRow}>
                            {n.tagIds.map((tag) => (
                              <Badge key={tag} label={tag} tone="neutral" size="sm" />
                            ))}
                          </View>
                        ) : null}
                        <MarkdownText content={n.contentMarkdown} />
                        <NoteAttachmentList
                          classroomId={id}
                          attachments={n.attachments ?? []}
                          isOwner={isOwner}
                          onChanged={invalidateClassroom}
                          onNotice={setNotice}
                          onError={setError}
                        />
                      </Card>
                    ))
                  )}
                </>
              ) : null}

              {activeTab === 'roster' && isOwner ? (
                <>
                  <Card>
                    <View style={styles.row}>
                      <Text style={styles.sectionTitle}>Classroom Controls</Text>
                      <View style={styles.rowActions}>
                        <Button
                          label={
                            classroom.requiresApproval
                              ? 'Approval: ON'
                              : 'Approval: OFF (Open)'
                          }
                          size="sm"
                          variant="secondary"
                          loading={updateClassroomMutation.isPending}
                          onPress={() =>
                            updateClassroomMutation.mutate({
                              requiresApproval: !classroom.requiresApproval,
                            })
                          }
                        />
                        <Button
                          label={classroom.isJoinLocked ? 'Unlock Joining' : 'Lock Joining'}
                          size="sm"
                          variant="secondary"
                          loading={updateClassroomMutation.isPending}
                          onPress={() =>
                            updateClassroomMutation.mutate({
                              isJoinLocked: !classroom.isJoinLocked,
                            })
                          }
                        />
                        {confirmRegen ? (
                          <>
                            <Button
                              label="Confirm Reset"
                              size="sm"
                              variant="danger"
                              loading={regenCodeMutation.isPending}
                              onPress={() => regenCodeMutation.mutate()}
                            />
                            <Button
                              label="Cancel"
                              size="sm"
                              variant="secondary"
                              onPress={() => setConfirmRegen(false)}
                            />
                          </>
                        ) : (
                          <Button
                            label="Regenerate Code"
                            size="sm"
                            variant="secondary"
                            onPress={() => setConfirmRegen(true)}
                          />
                        )}
                      </View>
                    </View>
                    <View style={styles.inlineFormRow}>
                      <View style={{ flex: 1, minWidth: 180 }}>
                        <Input
                          label="Section / Batch Label"
                          placeholder="CSE-A · Sem 4"
                          value={sectionDraft}
                          onChangeText={setSectionDraft}
                        />
                      </View>
                      <View style={styles.inlineBtnAlign}>
                        <Button
                          label="Save Section"
                          size="sm"
                          loading={updateClassroomMutation.isPending}
                          onPress={() =>
                            updateClassroomMutation.mutate({ section: sectionDraft.trim() })
                          }
                        />
                      </View>
                    </View>
                  </Card>

                  <Card>
                    <Text style={styles.sectionTitle}>
                      Pending Join Requests ({pendingRequests.length})
                    </Text>
                    {pendingRequests.length === 0 ? (
                      <Text style={styles.muted}>No pending join requests right now.</Text>
                    ) : (
                      pendingRequests.map((req) => (
                        <View key={req.studentId} style={styles.rosterRow}>
                          <View style={styles.row}>
                            <View style={{ flex: 1, gap: 2 }}>
                              <View style={styles.titleWrap}>
                                {req.rollNumber ? (
                                  <Badge label={req.rollNumber} tone="info" size="sm" />
                                ) : null}
                                <Text style={styles.itemTitle}>{req.studentName}</Text>
                                {req.section ? (
                                  <Badge label={req.section} tone="neutral" size="sm" />
                                ) : null}
                              </View>
                              <Text style={styles.muted}>{req.studentEmail}</Text>
                            </View>
                            <View style={styles.rowActions}>
                              <Button
                                label="Approve"
                                size="sm"
                                loading={reviewMemberMutation.isPending}
                                onPress={() =>
                                  reviewMemberMutation.mutate({
                                    studentId: req.studentId,
                                    decision: 'APPROVED',
                                  })
                                }
                              />
                              <Button
                                label="Reject"
                                size="sm"
                                variant="danger"
                                loading={reviewMemberMutation.isPending}
                                onPress={() =>
                                  reviewMemberMutation.mutate({
                                    studentId: req.studentId,
                                    decision: 'REJECTED',
                                  })
                                }
                              />
                            </View>
                          </View>
                        </View>
                      ))
                    )}
                  </Card>

                  <Card>
                    <Text style={styles.sectionTitle}>Approved Roster ({roster.length})</Text>
                    {roster.length === 0 ? (
                      <Text style={styles.muted}>
                        Share join code {classroom.joinCode} for students to enroll.
                      </Text>
                    ) : (
                      roster.map((m) => {
                        const isEditing = editingStudentId === m.studentId;
                        const isConfirmingRemove = confirmRemoveId === m.studentId;
                        return (
                          <View key={m.studentId} style={styles.rosterRow}>
                            <View style={styles.row}>
                              <View style={{ flex: 1, gap: 2 }}>
                                <View style={styles.titleWrap}>
                                  {m.rollNumber ? (
                                    <Badge label={m.rollNumber} tone="info" size="sm" />
                                  ) : null}
                                  <Text style={styles.itemTitle}>{m.studentName}</Text>
                                  {m.section ? (
                                    <Badge label={m.section} tone="neutral" size="sm" />
                                  ) : null}
                                </View>
                                <Text style={styles.muted}>{m.studentEmail}</Text>
                              </View>
                              <View style={styles.rowActions}>
                                <Pressable onPress={() => startEditMember(m)}>
                                  <Text style={styles.link}>Edit</Text>
                                </Pressable>
                                {isConfirmingRemove ? (
                                  <>
                                    <Pressable
                                      onPress={() => removeMemberMutation.mutate(m.studentId)}
                                    >
                                      <Text style={styles.dangerLink}>Confirm</Text>
                                    </Pressable>
                                    <Pressable onPress={() => setConfirmRemoveId(null)}>
                                      <Text style={styles.muted}>Cancel</Text>
                                    </Pressable>
                                  </>
                                ) : (
                                  <Pressable onPress={() => setConfirmRemoveId(m.studentId)}>
                                    <Text style={styles.dangerLink}>Remove</Text>
                                  </Pressable>
                                )}
                              </View>
                            </View>

                            {isEditing ? (
                              <View style={styles.editRosterBox}>
                                <View style={styles.splitRow}>
                                  <View style={styles.splitCol}>
                                    <Input
                                      label="Roll Number"
                                      placeholder="21CSE042"
                                      value={editRoll}
                                      onChangeText={setEditRoll}
                                    />
                                  </View>
                                  <View style={styles.splitCol}>
                                    <Input
                                      label="Section"
                                      placeholder="CSE-A"
                                      value={editSection}
                                      onChangeText={setEditSection}
                                    />
                                  </View>
                                </View>
                                <View style={styles.rowActions}>
                                  <Button
                                    label="Save"
                                    size="sm"
                                    loading={updateMemberMutation.isPending}
                                    onPress={() =>
                                      updateMemberMutation.mutate({
                                        studentId: m.studentId,
                                        rollNumber: editRoll.trim(),
                                        section: editSection.trim(),
                                      })
                                    }
                                  />
                                  <Button
                                    label="Cancel"
                                    size="sm"
                                    variant="secondary"
                                    onPress={() => setEditingStudentId(null)}
                                  />
                                </View>
                              </View>
                            ) : null}
                          </View>
                        );
                      })
                    )}
                  </Card>

                  <Card>
                    <View style={styles.row}>
                      <Text style={styles.sectionTitle}>Student Gradebook</Text>
                      <Pressable onPress={() => void handleExportCsv()}>
                        <Text style={styles.link}>Export CSV</Text>
                      </Pressable>
                    </View>
                    {gradebook.length === 0 ? (
                      <Text style={styles.muted}>No approved students enrolled yet.</Text>
                    ) : (
                      gradebook.map((row) => (
                        <View key={row.studentId} style={styles.row}>
                          <Text style={styles.itemTitle}>
                            {row.rollNumber ? `${row.rollNumber} · ` : ''}
                            {row.studentName}
                            {row.section ? ` (${row.section})` : ''}
                          </Text>
                          <Text style={styles.muted}>
                            {row.solvedAssignments}/{row.totalAssignments} solved ·{' '}
                            {row.totalPoints} pts
                          </Text>
                        </View>
                      ))
                    )}
                  </Card>
                </>
              ) : null}
            </>
          )}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: spacing.sm,
  },
  tabBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabBtnActive: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.borderBright,
  },
  tabText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  tabTextActive: {
    color: colors.text,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 2,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
    flex: 1,
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  splitRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  splitCol: {
    flex: 1,
    minWidth: 180,
  },
  inlineFormRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  inlineBtnAlign: {
    paddingBottom: 2,
  },
  title: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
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
    flexWrap: 'wrap',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.sm,
  },
  rosterRow: {
    gap: spacing.sm,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  editRosterBox: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 8,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  overdueText: {
    color: colors.danger,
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
  dangerLink: {
    color: colors.danger,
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
  diffFilterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  diffChip: {
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  diffChipActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderColor: 'rgba(255, 255, 255, 0.28)',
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
  paginationRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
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

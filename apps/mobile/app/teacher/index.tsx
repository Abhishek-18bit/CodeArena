import { ApiClientError } from '@codearena/api-client';
import { Difficulty } from '@codearena/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../src/components/ui/Button';
import { Card } from '../../src/components/ui/Card';
import { Input } from '../../src/components/ui/Input';
import { Screen } from '../../src/components/ui/Screen';
import { apiClient } from '../../src/lib/api';
import { colors, radius, spacing } from '../../src/theme/tokens';

type StudioTab = 'problem' | 'contest';

const TOPIC_OPTIONS = ['arrays', 'strings', 'hashing', 'binary-search', 'dynamic-programming', 'trees'];

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export default function TeacherStudioScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<StudioTab>('problem');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Problem builder state
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>(Difficulty.EASY);
  const [selectedTags, setSelectedTags] = useState<string[]>(['arrays']);
  const [description, setDescription] = useState('');
  const [constraints, setConstraints] = useState('');
  const [editorial, setEditorial] = useState('');
  const [sampleIn, setSampleIn] = useState('');
  const [sampleOut, setSampleOut] = useState('');
  const [hiddenIn, setHiddenIn] = useState('');
  const [hiddenOut, setHiddenOut] = useState('');

  // Contest builder state
  const [contestTitle, setContestTitle] = useState('');
  const [contestSlug, setContestSlug] = useState('');
  const [contestDesc, setContestDesc] = useState('');
  const [durationMins, setDurationMins] = useState('90');
  const [selectedProblemIds, setSelectedProblemIds] = useState<string[]>([]);

  const { data: problemsRes } = useQuery({
    queryKey: ['studio-problems'],
    queryFn: () => apiClient.problems.list({ limit: 50 }),
  });

  const createProblemMutation = useMutation({
    mutationFn: () =>
      apiClient.problems.create({
        title: title.trim(),
        slug: (slug.trim() || toSlug(title)).trim(),
        description: description.trim(),
        constraints: constraints.trim(),
        difficulty,
        isPublished: true,
        editorial: editorial.trim() || undefined,
        tagSlugs: selectedTags,
        testCases: [
          { input: sampleIn, expectedOutput: sampleOut, isHidden: false, orderIndex: 0 },
          ...(hiddenIn.trim() || hiddenOut.trim()
            ? [{ input: hiddenIn, expectedOutput: hiddenOut, isHidden: true, orderIndex: 1 }]
            : []),
        ],
      }),
    onSuccess: (res) => {
      setError(null);
      setNotice(`Problem "${res.data.title}" published!`);
      setTitle('');
      setSlug('');
      setDescription('');
      setConstraints('');
      setEditorial('');
      setSampleIn('');
      setSampleOut('');
      setHiddenIn('');
      setHiddenOut('');
      void queryClient.invalidateQueries({ queryKey: ['problems'] });
      void queryClient.invalidateQueries({ queryKey: ['studio-problems'] });
    },
    onError: (err) => {
      setNotice(null);
      setError(err instanceof ApiClientError ? err.message : 'Failed to create problem');
    },
  });

  const createContestMutation = useMutation({
    mutationFn: () => {
      const now = Date.now();
      const mins = Math.max(15, Number(durationMins) || 90);
      return apiClient.contests.create({
        title: contestTitle.trim(),
        slug: (contestSlug.trim() || toSlug(contestTitle)).trim(),
        description: contestDesc.trim(),
        startsAt: new Date(now).toISOString(),
        endsAt: new Date(now + mins * 60_000).toISOString(),
        penaltyPerWrongMinutes: 10,
        problems: selectedProblemIds.map((problemId, idx) => ({
          problemId,
          orderIndex: idx,
          points: 100,
        })),
      });
    },
    onSuccess: (res) => {
      setError(null);
      setNotice(`Contest "${res.data.title}" created and LIVE!`);
      setContestTitle('');
      setContestSlug('');
      setContestDesc('');
      setSelectedProblemIds([]);
      void queryClient.invalidateQueries({ queryKey: ['contests'] });
    },
    onError: (err) => {
      setNotice(null);
      setError(err instanceof ApiClientError ? err.message : 'Failed to create contest');
    },
  });

  function toggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  }

  function toggleProblemId(id: string) {
    setSelectedProblemIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  const problems = problemsRes?.data.items ?? [];

  return (
    <Screen scroll>
      <Stack.Screen options={{ headerShown: true, title: 'Teacher Studio' }} />

      <View style={styles.tabRow}>
        <Pressable
          onPress={() => setTab('problem')}
          style={[styles.pill, tab === 'problem' && styles.pillActive]}
        >
          <Text style={[styles.pillText, tab === 'problem' && styles.pillTextActive]}>
            Create Problem
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setTab('contest')}
          style={[styles.pill, tab === 'contest' && styles.pillActive]}
        >
          <Text style={[styles.pillText, tab === 'contest' && styles.pillTextActive]}>
            Create Contest
          </Text>
        </Pressable>
        <Pressable onPress={() => router.push('/classrooms')} style={styles.pill}>
          <Text style={styles.pillText}>Classrooms</Text>
        </Pressable>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {notice ? <Text style={styles.success}>{notice}</Text> : null}

      {tab === 'problem' ? (
        <Card>
          <Text style={styles.sectionTitle}>New Coding Problem</Text>
          <Input
            label="Title"
            placeholder="Maximum Subarray"
            value={title}
            onChangeText={(val) => {
              setTitle(val);
              if (!slug) setSlug(toSlug(val));
            }}
          />
          <Input label="Slug" placeholder="maximum-subarray" value={slug} onChangeText={setSlug} />

          <Text style={styles.label}>Difficulty</Text>
          <View style={styles.tabRow}>
            {[Difficulty.EASY, Difficulty.MEDIUM, Difficulty.HARD].map((diff) => (
              <Pressable
                key={diff}
                onPress={() => setDifficulty(diff)}
                style={[styles.pill, difficulty === diff && styles.pillActive]}
              >
                <Text style={[styles.pillText, difficulty === diff && styles.pillTextActive]}>
                  {diff}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Topics</Text>
          <View style={styles.tabRow}>
            {TOPIC_OPTIONS.map((tag) => (
              <Pressable
                key={tag}
                onPress={() => toggleTag(tag)}
                style={[styles.pill, selectedTags.includes(tag) && styles.pillActive]}
              >
                <Text
                  style={[styles.pillText, selectedTags.includes(tag) && styles.pillTextActive]}
                >
                  {tag}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Problem Description (Markdown)</Text>
          <TextInput
            multiline
            value={description}
            onChangeText={setDescription}
            placeholder="Describe the problem, input format, and output format..."
            placeholderTextColor={colors.textMuted}
            style={[styles.textArea, { minHeight: 100 }]}
          />

          <Input
            label="Constraints"
            placeholder="1 <= n <= 10^5"
            value={constraints}
            onChangeText={setConstraints}
          />
          <Input
            label="Editorial (Optional)"
            placeholder="Explain the optimal approach..."
            multiline
            value={editorial}
            onChangeText={setEditorial}
          />
          <Input label="Sample Input" multiline value={sampleIn} onChangeText={setSampleIn} />
          <Input label="Sample Expected Output" multiline value={sampleOut} onChangeText={setSampleOut} />
          <Input label="Hidden Test Input (Optional)" multiline value={hiddenIn} onChangeText={setHiddenIn} />
          <Input
            label="Hidden Expected Output (Optional)"
            multiline
            value={hiddenOut}
            onChangeText={setHiddenOut}
          />

          <Button
            label="Publish Problem"
            onPress={() => createProblemMutation.mutate()}
            loading={createProblemMutation.isPending}
            disabled={title.trim().length < 2 || description.trim().length < 10}
          />
        </Card>
      ) : (
        <Card>
          <Text style={styles.sectionTitle}>Host a Live Contest</Text>
          <Input
            label="Contest Title"
            placeholder="CS101 Weekly Lab Contest"
            value={contestTitle}
            onChangeText={(val) => {
              setContestTitle(val);
              if (!contestSlug) setContestSlug(toSlug(val));
            }}
          />
          <Input
            label="Contest Slug"
            placeholder="cs101-weekly-lab"
            value={contestSlug}
            onChangeText={setContestSlug}
          />
          <Input
            label="Description"
            placeholder="Timed lab contest for DSA batch"
            value={contestDesc}
            onChangeText={setContestDesc}
          />
          <Input
            label="Duration (Minutes)"
            keyboardType="numeric"
            value={durationMins}
            onChangeText={setDurationMins}
          />

          <Text style={styles.label}>Select Problems ({selectedProblemIds.length} selected)</Text>
          <View style={styles.tabRow}>
            {problems.map((p) => (
              <Pressable
                key={p.id}
                onPress={() => toggleProblemId(p.id)}
                style={[styles.pill, selectedProblemIds.includes(p.id) && styles.pillActive]}
              >
                <Text
                  style={[
                    styles.pillText,
                    selectedProblemIds.includes(p.id) && styles.pillTextActive,
                  ]}
                >
                  {p.title}
                </Text>
              </Pressable>
            ))}
          </View>

          <Button
            label="Launch Contest Now"
            onPress={() => createContestMutation.mutate()}
            loading={createContestMutation.isPending}
            disabled={contestTitle.trim().length < 3 || selectedProblemIds.length === 0}
          />
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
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
  sectionTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
  },
  label: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  textArea: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.sm,
    color: colors.text,
    fontSize: 14,
    textAlignVertical: 'top',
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
});

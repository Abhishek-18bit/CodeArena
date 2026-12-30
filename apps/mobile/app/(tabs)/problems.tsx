import { Difficulty, ExecutionMode, Verdict } from '@codearena/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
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
import { Badge, type BadgeTone } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Card } from '../../src/components/ui/Card';
import { Icon } from '../../src/components/ui/Icons';
import { Screen } from '../../src/components/ui/Screen';
import { apiClient } from '../../src/lib/api';
import { colors, radius, spacing, typography } from '../../src/theme/tokens';

const DIFFICULTIES: Array<{ label: string; value?: Difficulty }> = [
  { label: 'All' },
  { label: 'Easy', value: Difficulty.EASY },
  { label: 'Medium', value: Difficulty.MEDIUM },
  { label: 'Hard', value: Difficulty.HARD },
];

const TOPICS = [
  { label: 'All Topics', slug: undefined },
  { label: 'Arrays', slug: 'arrays' },
  { label: 'Strings', slug: 'strings' },
  { label: 'Hashing', slug: 'hashing' },
  { label: 'Sorting', slug: 'sorting' },
  { label: 'Searching', slug: 'searching' },
  { label: 'Linked Lists', slug: 'linked-lists' },
  { label: 'Trees', slug: 'trees' },
  { label: 'Graphs', slug: 'graphs' },
  { label: 'Dynamic Programming', slug: 'dynamic-programming' },
  { label: 'Greedy', slug: 'greedy' },
  { label: 'Stack & Queue', slug: 'stack-and-queue' },
  { label: 'Binary Search', slug: 'binary-search' },
];

function isHovered(state: unknown): boolean {
  return Boolean((state as { hovered?: boolean }).hovered);
}

function difficultyTone(difficulty: Difficulty): BadgeTone {
  if (difficulty === Difficulty.EASY) return 'success';
  if (difficulty === Difficulty.MEDIUM) return 'warning';
  return 'danger';
}

function formatDifficultyLabel(difficulty: Difficulty): string {
  return difficulty.charAt(0) + difficulty.slice(1).toLowerCase();
}

export default function ProblemsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();
  const isTable = width >= 768;

  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [difficulty, setDifficulty] = useState<Difficulty | undefined>(undefined);
  const [topic, setTopic] = useState<string | undefined>(undefined);
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [unsolvedOnly, setUnsolvedOnly] = useState(false);
  const [page, setPage] = useState(1);

  const { data, isLoading, error } = useQuery({
    queryKey: ['problems', search, difficulty, topic, bookmarkedOnly, page],
    queryFn: () =>
      apiClient.problems.list({
        page,
        search: search.trim() || undefined,
        difficulty,
        topic,
        bookmarked: bookmarkedOnly ? true : undefined,
        limit: 20,
      }),
  });

  const { data: submissionsRes } = useQuery({
    queryKey: ['my-submissions-status'],
    queryFn: () => apiClient.submissions.list({ limit: 100 }),
  });

  const statusByProblem = new Map<string, 'SOLVED' | 'ATTEMPTED'>();
  for (const sub of submissionsRes?.data.items ?? []) {
    if (sub.mode !== ExecutionMode.SUBMIT) continue;
    if (sub.verdict === Verdict.ACCEPTED) {
      statusByProblem.set(sub.problemId, 'SOLVED');
    } else if (!statusByProblem.has(sub.problemId)) {
      statusByProblem.set(sub.problemId, 'ATTEMPTED');
    }
  }

  const bookmarkMutation = useMutation({
    mutationFn: ({ id, isBookmarked }: { id: string; isBookmarked: boolean }) =>
      isBookmarked ? apiClient.problems.unbookmark(id) : apiClient.problems.bookmark(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['problems'] });
    },
  });

  const rawItems = data?.data.items ?? [];
  const items = unsolvedOnly
    ? rawItems.filter((p) => statusByProblem.get(p.id) !== 'SOLVED')
    : rawItems;
  const pagination = data?.data.pagination;
  const totalCount = pagination?.total ?? items.length;
  const solvedCount = Array.from(statusByProblem.values()).filter((s) => s === 'SOLVED').length;
  const hasActiveFilters = Boolean(
    search.trim() || difficulty || topic || bookmarkedOnly || unsolvedOnly,
  );

  function resetAllFilters() {
    setSearch('');
    setDifficulty(undefined);
    setTopic(undefined);
    setBookmarkedOnly(false);
    setUnsolvedOnly(false);
    setPage(1);
  }

  function pickRandom() {
    if (items.length === 0) return;
    const chosen = items[Math.floor(Math.random() * items.length)]!;
    router.push({ pathname: '/editor/[problemId]', params: { problemId: chosen.id } });
  }

  function renderStatusIcon(problemId: string) {
    const st = statusByProblem.get(problemId);
    if (st === 'SOLVED') {
      return <Icon name="checkCircle" size={16} color={colors.success} />;
    }
    if (st === 'ATTEMPTED') {
      return <Icon name="attemptCircle" size={16} color={colors.warning} />;
    }
    return <Icon name="emptyCircle" size={16} color="#475569" />;
  }

  const topicChips = TOPICS.map((item) => {
    const active = topic === item.slug;
    return (
      <Pressable
        key={item.label}
        onPress={() => {
          setTopic(item.slug);
          setPage(1);
        }}
        accessibilityRole="button"
        accessibilityLabel={`Filter topic ${item.label}`}
        style={(state) => [
          styles.topicChip,
          isHovered(state) && !active && styles.topicChipHover,
          active && styles.topicChipActive,
        ]}
      >
        <Text style={[styles.topicChipText, active && styles.topicChipTextActive]}>
          {item.label}
        </Text>
      </Pressable>
    );
  });

  return (
    <Screen scroll>
      {/* Page Header */}
      <View style={styles.pageHeader}>
        <View style={styles.headerTitles}>
          <Text style={styles.pageTitle}>Problem Library</Text>
          <Text style={styles.pageSubtitle}>
            {totalCount} {totalCount === 1 ? 'problem' : 'problems'} · {solvedCount} solved
          </Text>
        </View>
        <View style={styles.headerStats}>
          <Badge label={`${solvedCount} Solved`} tone="success" size="sm" />
        </View>
      </View>

      {/* Enterprise Filter Toolbar */}
      <View style={styles.toolbarWrap}>
        <View style={[styles.primaryToolbar, !isTable && styles.primaryToolbarStack]}>
          <View
            style={[
              styles.searchBox,
              searchFocused && styles.searchBoxFocused,
              isTable ? { flex: 1, minWidth: 220 } : { width: '100%' },
            ]}
          >
            <Icon name="search" size={15} color={colors.textMuted} />
            <TextInput
              placeholder="Search problems by title or slug..."
              placeholderTextColor={colors.textMuted}
              value={search}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              onChangeText={(text) => {
                setSearch(text);
                setPage(1);
              }}
              accessibilityLabel="Search problems"
              style={styles.searchInput}
            />
            {search.length > 0 ? (
              <Pressable
                onPress={() => {
                  setSearch('');
                  setPage(1);
                }}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                style={styles.clearBtn}
              >
                <Icon name="close" size={14} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.controlsCluster}>
            {/* Segmented Difficulty Filter */}
            <View style={styles.segmentedGroup}>
              {DIFFICULTIES.map((item, idx) => {
                const active = difficulty === item.value;
                return (
                  <Pressable
                    key={item.label}
                    onPress={() => {
                      setDifficulty(item.value);
                      setPage(1);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Filter difficulty ${item.label}`}
                    style={(state) => [
                      styles.segmentBtn,
                      idx > 0 && styles.segmentDivider,
                      isHovered(state) && !active && styles.segmentBtnHover,
                      active && styles.segmentBtnActive,
                    ]}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              onPress={() => {
                setBookmarkedOnly((v) => !v);
                setPage(1);
              }}
              accessibilityRole="button"
              accessibilityLabel="Toggle bookmarked problems"
              style={(state) => [
                styles.toggleBtn,
                isHovered(state) && !bookmarkedOnly && styles.toggleBtnHover,
                bookmarkedOnly && styles.toggleBtnActive,
              ]}
            >
              <Icon
                name={bookmarkedOnly ? 'star' : 'starOutline'}
                size={14}
                color={bookmarkedOnly ? colors.warning : colors.textMuted}
              />
              <Text style={[styles.toggleText, bookmarkedOnly && styles.toggleTextActive]}>
                Bookmarked
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setUnsolvedOnly((v) => !v)}
              accessibilityRole="button"
              accessibilityLabel="Toggle unsolved problems"
              style={(state) => [
                styles.toggleBtn,
                isHovered(state) && !unsolvedOnly && styles.toggleBtnHover,
                unsolvedOnly && styles.toggleBtnActive,
              ]}
            >
              <Text style={[styles.toggleText, unsolvedOnly && styles.toggleTextActive]}>
                Unsolved
              </Text>
            </Pressable>

            <Pressable
              onPress={pickRandom}
              accessibilityRole="button"
              accessibilityLabel="Pick random problem"
              style={(state) => [
                styles.randomBtn,
                isHovered(state) && styles.toggleBtnHover,
              ]}
            >
              <Icon name="shuffle" size={14} color={colors.textSecondary} />
              <Text style={styles.randomBtnText}>Pick Random</Text>
            </Pressable>
          </View>
        </View>

        {/* Topics Row — fixed vertical height / wrap on desktop */}
        <View style={styles.topicsRowHeader}>
          {isTable ? (
            <View style={styles.topicsWrap}>{topicChips}</View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipsScroll}
              contentContainerStyle={styles.chipsScrollContent}
            >
              {topicChips}
            </ScrollView>
          )}
          {hasActiveFilters ? (
            <Pressable onPress={resetAllFilters} accessibilityRole="button" style={styles.resetBtn}>
              <Text style={styles.resetBtnText}>Reset filters</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {isLoading ? <ActivityIndicator color={colors.primary} style={styles.loader} /> : null}
      {error ? <Text style={styles.errorText}>Failed to load problems.</Text> : null}

      {!isLoading && items.length === 0 ? (
        <Card>
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>No problems match your filters</Text>
            <Text style={styles.emptyCopy}>
              Try clearing your search query or adjusting difficulty and topic filters.
            </Text>
            {hasActiveFilters ? (
              <Button label="Clear all filters" variant="secondary" onPress={resetAllFilters} />
            ) : null}
          </View>
        </Card>
      ) : null}

      {isTable && items.length > 0 ? (
        <View style={styles.tableWrap}>
          <View style={styles.tableHeader}>
            <Text style={[styles.th, { width: 44 }]}>Status</Text>
            <Text style={[styles.th, { width: 40 }]}>#</Text>
            <Text style={[styles.th, { flex: 2 }]}>Title</Text>
            <Text style={[styles.th, { width: 110 }]}>Difficulty</Text>
            <Text style={[styles.th, { flex: 1.5 }]}>Topics</Text>
            <Text style={[styles.th, { width: 76, textAlign: 'right' }]}>Save</Text>
          </View>

          {items.map((problem, index) => {
            const rowNum = (page - 1) * 20 + index + 1;
            const visibleTags = problem.tags.slice(0, 3);
            const overflowCount = Math.max(0, problem.tags.length - 3);
            return (
              <Pressable
                key={problem.id}
                onPress={() =>
                  router.push({ pathname: '/editor/[problemId]', params: { problemId: problem.id } })
                }
                accessibilityRole="button"
                accessibilityLabel={`Open ${problem.title} in editor`}
                style={(state) => [
                  styles.tableRow,
                  index % 2 === 1 && styles.tableRowAlt,
                  isHovered(state) && styles.tableRowHover,
                ]}
              >
                <View style={{ width: 44, alignItems: 'flex-start' }}>
                  {renderStatusIcon(problem.id)}
                </View>
                <Text style={[styles.tdIndex, { width: 40 }]}>{rowNum}</Text>
                <Text style={[styles.tdTitle, { flex: 2 }]} numberOfLines={1}>
                  {problem.title}
                </Text>
                <View style={{ width: 110, alignItems: 'flex-start' }}>
                  <Badge
                    label={formatDifficultyLabel(problem.difficulty)}
                    tone={difficultyTone(problem.difficulty)}
                    size="sm"
                  />
                </View>
                <View style={[styles.topicPillsCol, { flex: 1.5 }]}>
                  {visibleTags.map((tag) => (
                    <View key={tag.id} style={styles.mutedTagChip}>
                      <Text style={styles.mutedTagText}>{tag.name}</Text>
                    </View>
                  ))}
                  {overflowCount > 0 ? (
                    <View style={styles.mutedTagChip}>
                      <Text style={styles.mutedTagText}>+{overflowCount}</Text>
                    </View>
                  ) : null}
                </View>
                <View style={styles.rowActionsCol}>
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation?.();
                      router.push({ pathname: '/problems/[id]', params: { id: problem.id } });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Problem summary for ${problem.title}`}
                    style={(state) => [
                      styles.iconActionBtn,
                      isHovered(state) && styles.iconActionBtnHover,
                    ]}
                  >
                    <Icon name="info" size={14} color={colors.textMuted} />
                  </Pressable>
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation?.();
                      bookmarkMutation.mutate({ id: problem.id, isBookmarked: problem.isBookmarked });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={
                      problem.isBookmarked
                        ? `Remove bookmark for ${problem.title}`
                        : `Bookmark ${problem.title}`
                    }
                    style={(state) => [
                      styles.iconActionBtn,
                      isHovered(state) && styles.iconActionBtnHover,
                    ]}
                  >
                    <Icon
                      name={problem.isBookmarked ? 'star' : 'starOutline'}
                      size={16}
                      color={problem.isBookmarked ? colors.warning : colors.textMuted}
                    />
                  </Pressable>
                </View>
              </Pressable>
            );
          })}

          {/* Table Footer */}
          <View style={styles.tableFooter}>
            <Text style={styles.footerText}>
              Showing {items.length} of {totalCount} {totalCount === 1 ? 'problem' : 'problems'}
            </Text>
            {pagination && pagination.totalPages > 1 ? (
              <View style={styles.paginationControls}>
                <Pressable
                  disabled={page <= 1}
                  onPress={() => setPage((p) => Math.max(1, p - 1))}
                  accessibilityRole="button"
                  accessibilityLabel="Previous page"
                  style={[styles.pageBtn, page <= 1 && styles.pageBtnDisabled]}
                >
                  <Icon name="chevronLeft" size={14} color={colors.textSecondary} />
                  <Text style={styles.pageBtnText}>Prev</Text>
                </Pressable>
                <Text style={styles.pageText}>
                  Page {pagination.page} of {pagination.totalPages}
                </Text>
                <Pressable
                  disabled={page >= pagination.totalPages}
                  onPress={() => setPage((p) => p + 1)}
                  accessibilityRole="button"
                  accessibilityLabel="Next page"
                  style={[
                    styles.pageBtn,
                    page >= pagination.totalPages && styles.pageBtnDisabled,
                  ]}
                >
                  <Text style={styles.pageBtnText}>Next</Text>
                  <Icon name="chevronRight" size={14} color={colors.textSecondary} />
                </Pressable>
              </View>
            ) : null}
          </View>
        </View>
      ) : (
        <>
          {items.map((problem) => (
            <Pressable
              key={problem.id}
              onPress={() =>
                router.push({ pathname: '/editor/[problemId]', params: { problemId: problem.id } })
              }
            >
              <Card>
                <View style={styles.rowHeader}>
                  <View style={styles.mobileTitleRow}>
                    {renderStatusIcon(problem.id)}
                    <Text style={styles.problemTitle}>{problem.title}</Text>
                  </View>
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation?.();
                      bookmarkMutation.mutate({ id: problem.id, isBookmarked: problem.isBookmarked });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Bookmark ${problem.title}`}
                  >
                    <Icon
                      name={problem.isBookmarked ? 'star' : 'starOutline'}
                      size={18}
                      color={problem.isBookmarked ? colors.warning : colors.textMuted}
                    />
                  </Pressable>
                </View>
                <View style={styles.topicPillsCol}>
                  <Badge
                    label={formatDifficultyLabel(problem.difficulty)}
                    tone={difficultyTone(problem.difficulty)}
                    size="sm"
                  />
                  {problem.tags.map((tag) => (
                    <View key={tag.id} style={styles.mutedTagChip}>
                      <Text style={styles.mutedTagText}>{tag.name}</Text>
                    </View>
                  ))}
                </View>
              </Card>
            </Pressable>
          ))}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    paddingBottom: spacing.xs,
  },
  headerTitles: {
    gap: 2,
  },
  pageTitle: {
    color: colors.text,
    ...typography.h1,
  },
  pageSubtitle: {
    color: colors.textMuted,
    ...typography.caption,
    fontVariant: ['tabular-nums'],
  },
  headerStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  toolbarWrap: {
    gap: 10,
  },
  primaryToolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  primaryToolbarStack: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  searchBox: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.borderBright,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 12,
  },
  searchBoxFocused: {
    borderColor: colors.borderFocus,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    color: colors.text,
    fontSize: 13,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  clearBtn: {
    padding: 4,
    borderRadius: radius.sm,
  },
  controlsCluster: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  segmentedGroup: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderBright,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  segmentBtn: {
    height: '100%',
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  segmentDivider: {
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
  },
  segmentBtnHover: {
    backgroundColor: colors.surfaceAlt,
  },
  segmentBtnActive: {
    backgroundColor: colors.surfaceElevated,
  },
  segmentText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  segmentTextActive: {
    color: colors.text,
  },
  toggleBtn: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderBright,
    borderRadius: radius.md,
  },
  toggleBtnHover: {
    backgroundColor: colors.surfaceAlt,
  },
  toggleBtnActive: {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.borderBright,
  },
  toggleText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  toggleTextActive: {
    color: colors.text,
  },
  randomBtn: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderBright,
    borderRadius: radius.md,
  },
  randomBtnText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  topicsRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  topicsWrap: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  chipsScroll: {
    flexGrow: 0,
    flexShrink: 0,
    maxHeight: 36,
  },
  chipsScrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  topicChip: {
    height: 28,
    paddingHorizontal: 10,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  topicChipHover: {
    borderColor: colors.borderBright,
  },
  topicChipActive: {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.borderBright,
  },
  topicChipText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  topicChipTextActive: {
    color: colors.text,
  },
  resetBtn: {
    height: 28,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  resetBtnText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  loader: {
    marginTop: spacing.lg,
  },
  errorText: {
    color: colors.danger,
    fontSize: 14,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
    gap: spacing.sm,
  },
  emptyTitle: {
    color: colors.text,
    ...typography.h3,
  },
  emptyCopy: {
    color: colors.textMuted,
    ...typography.body,
    textAlign: 'center',
  },
  tableWrap: {
    backgroundColor: Platform.OS === 'web' ? colors.surfaceMatte : colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderTopColor: colors.rimTop,
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? ({
          boxShadow:
            '0 14px 34px rgba(0, 0, 0, 0.52), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
        } as object)
      : {}),
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
    backgroundColor: colors.surfaceAlt,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.sm,
  },
  th: {
    color: colors.textMuted,
    ...typography.micro,
    textTransform: 'uppercase',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.sm,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  tableRowAlt: {
    backgroundColor: 'rgba(23, 27, 38, 0.35)',
  },
  tableRowHover: {
    backgroundColor: 'rgba(255, 255, 255, 0.035)',
  },
  tdIndex: {
    color: colors.textMuted,
    fontSize: 12,
    fontFamily: 'monospace',
    fontVariant: ['tabular-nums'],
  },
  tdTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  topicPillsCol: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 5,
  },
  mutedTagChip: {
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
  },
  mutedTagText: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '500',
  },
  rowActionsCol: {
    width: 76,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  iconActionBtn: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconActionBtnHover: {
    backgroundColor: colors.surfaceElevated,
  },
  tableFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    backgroundColor: colors.surface,
  },
  footerText: {
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  paginationControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pageBtn: {
    height: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pageBtnDisabled: {
    opacity: 0.45,
  },
  pageBtnText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  pageText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  rowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  mobileTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  problemTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
  },
});

import { Difficulty, ExecutionMode, Verdict } from '@codearena/shared-types';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Badge, type BadgeTone } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Card } from '../../src/components/ui/Card';
import { Icon } from '../../src/components/ui/Icons';
import { Screen } from '../../src/components/ui/Screen';
import { apiClient } from '../../src/lib/api';
import { colors, radius, spacing, typography } from '../../src/theme/tokens';

function isHovered(state: unknown): boolean {
  return Boolean((state as { hovered?: boolean }).hovered);
}

function difficultyTone(difficulty: Difficulty): BadgeTone {
  if (difficulty === Difficulty.EASY) return 'success';
  if (difficulty === Difficulty.MEDIUM) return 'warning';
  return 'danger';
}

function formatDifficulty(difficulty: Difficulty): string {
  return difficulty.charAt(0) + difficulty.slice(1).toLowerCase();
}

export default function StudyTracksScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isTwoCol = width >= 900;
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);

  const { data: tracksRes, isLoading: isTracksLoading } = useQuery({
    queryKey: ['study-tracks'],
    queryFn: () => apiClient.tracks.list(),
  });

  const tracks = tracksRes?.data ?? [];
  const activeSlug = selectedSlug ?? tracks[0]?.slug ?? null;

  const { data: detailRes, isLoading: isDetailLoading } = useQuery({
    queryKey: ['study-track-detail', activeSlug],
    queryFn: () => apiClient.tracks.getBySlug(activeSlug!),
    enabled: Boolean(activeSlug),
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

  const totalAcrossTracks = tracks.reduce((acc, t) => acc + t.totalProblems, 0);
  const solvedAcrossTracks = tracks.reduce((acc, t) => acc + t.solvedProblems, 0);
  const activeDetail = detailRes?.data;
  const activeProblems = activeDetail?.problems ?? [];
  const nextUnsolved =
    activeProblems.find((p) => statusByProblem.get(p.id) !== 'SOLVED') ?? activeProblems[0];

  return (
    <Screen scroll maxWidth={1080}>
      <Stack.Screen options={{ headerShown: true, title: 'Study Tracks' }} />

      {/* Context Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Text style={styles.eyebrow}>CURATED ROADMAPS</Text>
          <Text style={styles.pageTitle}>Study Tracks</Text>
          <Text style={styles.subtitle}>
            Master core data structures and interview patterns step by step
          </Text>
        </View>
        {tracks.length > 0 ? (
          <View style={styles.overallPill}>
            <Icon name="checkCircle" size={14} color={colors.success} />
            <Text style={styles.overallText}>
              {solvedAcrossTracks} / {totalAcrossTracks} problems completed
            </Text>
          </View>
        ) : null}
      </View>

      {isTracksLoading ? (
        <View style={[styles.twoCol, !isTwoCol && styles.colStack]}>
          <View style={styles.leftCol}>
            <View style={styles.skeletonCard} />
            <View style={styles.skeletonCard} />
          </View>
          <View style={styles.rightCol}>
            <View style={[styles.skeletonCard, { height: 220 }]} />
          </View>
        </View>
      ) : tracks.length === 0 ? (
        <Card>
          <Text style={styles.emptyTitle}>No study tracks available yet</Text>
          <Text style={styles.subtitle}>
            Check back soon for curated problem roadmaps or practice directly in the Problem Library.
          </Text>
          <Button
            size="sm"
            label="Browse Problem Library"
            variant="secondary"
            onPress={() => router.push('/(tabs)/problems')}
          />
        </Card>
      ) : (
        <View style={[styles.twoCol, !isTwoCol && styles.colStack]}>
          {/* Left Column: Track Catalog Selector */}
          <View style={styles.leftCol}>
            {tracks.map((track) => {
              const isSelected = track.slug === activeSlug;
              const pct =
                track.totalProblems > 0
                  ? Math.round((track.solvedProblems / track.totalProblems) * 100)
                  : 0;

              return (
                <Pressable
                  key={track.id}
                  onPress={() => setSelectedSlug(track.slug)}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${track.title} study track`}
                  style={(state) => [
                    styles.trackCard,
                    isHovered(state) && !isSelected && styles.trackCardHover,
                    isSelected && styles.trackCardActive,
                  ]}
                >
                  <View style={styles.trackCardTop}>
                    <View style={styles.trackTitleWrap}>
                      <Icon
                        name="compass"
                        size={15}
                        color={isSelected ? colors.text : colors.textMuted}
                      />
                      <Text style={styles.trackTitle} numberOfLines={1}>
                        {track.title}
                      </Text>
                    </View>
                    <View style={styles.progressPill}>
                      <Text style={styles.progressPillText}>
                        {track.solvedProblems}/{track.totalProblems} · {pct}%
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.trackDesc} numberOfLines={2}>
                    {track.description}
                  </Text>

                  <View style={styles.trackBar}>
                    <View style={[styles.trackFill, { width: `${pct}%` }]} />
                  </View>
                </Pressable>
              );
            })}
          </View>

          {/* Right Column: Active Track Curriculum Panel */}
          <View style={styles.rightCol}>
            <Card style={styles.curriculumCard}>
              {isDetailLoading ? (
                <View style={styles.skeletonList}>
                  <View style={styles.skeletonLine} />
                  <View style={styles.skeletonLine} />
                  <View style={styles.skeletonLine} />
                </View>
              ) : activeDetail ? (
                <>
                  <View style={styles.curriculumHeader}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={styles.curriculumTitle}>{activeDetail.title}</Text>
                      <Text style={styles.subtitle}>{activeDetail.description}</Text>
                    </View>
                    {nextUnsolved ? (
                      <Button
                        size="sm"
                        label="Continue Next Unsolved"
                        onPress={() =>
                          router.push({
                            pathname: '/editor/[problemId]',
                            params: { problemId: nextUnsolved.id },
                          })
                        }
                      />
                    ) : null}
                  </View>

                  <View style={styles.stepList}>
                    {activeProblems.length === 0 ? (
                      <Text style={styles.subtitle}>No problems assigned to this track yet.</Text>
                    ) : (
                      activeProblems.map((prob, index) => {
                        const status = statusByProblem.get(prob.id);
                        return (
                          <Pressable
                            key={prob.id}
                            onPress={() =>
                              router.push({
                                pathname: '/editor/[problemId]',
                                params: { problemId: prob.id },
                              })
                            }
                            accessibilityRole="button"
                            accessibilityLabel={`Open step ${index + 1}: ${prob.title}`}
                            style={(state) => [
                              styles.stepRow,
                              index > 0 && styles.stepDivider,
                              isHovered(state) && styles.stepRowHover,
                            ]}
                          >
                            <View style={styles.stepLeft}>
                              <Text style={styles.stepIndex}>
                                {String(index + 1).padStart(2, '0')}
                              </Text>
                              {status === 'SOLVED' ? (
                                <Icon name="checkCircle" size={16} color={colors.success} />
                              ) : status === 'ATTEMPTED' ? (
                                <Icon name="attemptCircle" size={16} color={colors.warning} />
                              ) : (
                                <Icon name="emptyCircle" size={16} color={colors.textMuted} />
                              )}
                              <Text style={styles.stepTitle} numberOfLines={1}>
                                {prob.title}
                              </Text>
                            </View>

                            <View style={styles.stepRight}>
                              <Badge
                                label={formatDifficulty(prob.difficulty)}
                                tone={difficultyTone(prob.difficulty)}
                                size="sm"
                              />
                              <Icon name="arrowRight" size={13} color={colors.textMuted} />
                            </View>
                          </Pressable>
                        );
                      })
                    )}
                  </View>
                </>
              ) : null}
            </Card>
          </View>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: spacing.md,
    paddingBottom: spacing.xs,
  },
  headerLeft: {
    gap: 3,
  },
  eyebrow: {
    color: colors.textMuted,
    ...typography.micro,
    letterSpacing: 0.6,
  },
  pageTitle: {
    color: colors.text,
    ...typography.h1,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  overallPill: {
    height: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  overallText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  twoCol: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'flex-start',
  },
  colStack: {
    flexDirection: 'column',
  },
  leftCol: {
    flex: 4,
    width: '100%',
    gap: 10,
  },
  rightCol: {
    flex: 6,
    width: '100%',
  },
  trackCard: {
    backgroundColor: Platform.OS === 'web' ? colors.surfaceMatte : colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderTopColor: colors.rimTop,
    borderRadius: radius.lg,
    padding: 14,
    gap: 8,
    ...(Platform.OS === 'web'
      ? ({
          cursor: 'pointer',
          boxShadow:
            '0 14px 34px rgba(0, 0, 0, 0.52), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
        } as object)
      : {}),
  },
  trackCardHover: {
    backgroundColor: colors.surfaceAlt,
  },
  trackCardActive: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.borderBright,
  },
  trackCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  trackTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  trackTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
  },
  progressPill: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: colors.border,
  },
  progressPillText: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  trackDesc: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  trackBar: {
    height: 4,
    backgroundColor: '#1E1E22',
    borderRadius: radius.full,
    overflow: 'hidden',
    marginTop: 2,
  },
  trackFill: {
    height: '100%',
    backgroundColor: colors.success,
    borderRadius: radius.full,
  },
  curriculumCard: {
    padding: 0,
    overflow: 'hidden',
  },
  curriculumHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  curriculumTitle: {
    color: colors.text,
    ...typography.h2,
  },
  stepList: {
    paddingVertical: 4,
  },
  stepRow: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    gap: spacing.sm,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  stepDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  stepRowHover: {
    backgroundColor: colors.surfaceAlt,
  },
  stepLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  stepIndex: {
    color: colors.textMuted,
    fontSize: 12,
    fontFamily: 'monospace',
    fontVariant: ['tabular-nums'],
    width: 22,
  },
  stepTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  stepRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    color: colors.text,
    ...typography.h3,
  },
  skeletonCard: {
    height: 98,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  skeletonList: {
    padding: 16,
    gap: 10,
  },
  skeletonLine: {
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
  },
});

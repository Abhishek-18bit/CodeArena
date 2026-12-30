import { RoleName } from '@codearena/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Card } from '../../src/components/ui/Card';
import { Icon, type IconName } from '../../src/components/ui/Icons';
import { Screen } from '../../src/components/ui/Screen';
import { apiClient } from '../../src/lib/api';
import { useAuthStore } from '../../src/stores/auth.store';
import { colors, radius, spacing, typography } from '../../src/theme/tokens';

function isHovered(state: unknown): boolean {
  return Boolean((state as { hovered?: boolean }).hovered);
}

function heatColor(count: number, isFrozen: boolean): string {
  if (isFrozen && count === 0) return colors.info;
  if (count <= 0) return '#1E1E22';
  if (count === 1) return '#064E3B';
  if (count <= 3) return '#047857';
  return '#10B981';
}

function achievementIcon(code: string): IconName {
  if (code.includes('STREAK')) return 'flame';
  if (code.includes('FIRST')) return 'target';
  if (code.includes('CONTEST')) return 'trophy';
  return 'award';
}

function DifficultyRow({
  label,
  count,
  denominator,
  dotColor,
}: {
  label: string;
  count: number;
  denominator: number;
  dotColor: string;
}) {
  const pct = denominator > 0 ? Math.min(100, Math.round((count / denominator) * 100)) : 0;

  return (
    <View style={styles.diffRow}>
      <View style={styles.diffLabelWrap}>
        <View style={[styles.dot, { backgroundColor: dotColor }]} />
        <Text style={styles.diffLabel}>{label}</Text>
      </View>
      <View style={styles.diffRight}>
        <View style={styles.miniTrack}>
          <View style={[styles.miniFill, { width: `${pct}%`, backgroundColor: dotColor }]} />
        </View>
        <Text style={styles.diffCount}>{count}</Text>
      </View>
    </View>
  );
}

export default function DashboardScreen() {
  const user = useAuthStore((state) => state.user);
  const router = useRouter();
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();
  const isTwoCol = width >= 900;
  const [freezeNotice, setFreezeNotice] = useState<string | null>(null);

  const { data: dashboardRes } = useQuery({
    queryKey: ['analytics-dashboard', user?.id],
    queryFn: () => apiClient.analytics.dashboard(),
    enabled: Boolean(user?.id),
  });

  const { data: streakRes } = useQuery({
    queryKey: ['analytics-streak-status', user?.id],
    queryFn: () => apiClient.analytics.streakStatus(),
    enabled: Boolean(user?.id),
  });

  const { data: dailyRes } = useQuery({
    queryKey: ['daily-challenge', user?.id],
    queryFn: () => apiClient.problems.daily(),
    enabled: Boolean(user?.id),
  });

  const { data: topicsRes } = useQuery({
    queryKey: ['analytics-topics', user?.id],
    queryFn: () => apiClient.analytics.topics(),
    enabled: Boolean(user?.id),
  });

  const { data: activityRes } = useQuery({
    queryKey: ['analytics-activity', user?.id, 84],
    queryFn: () => apiClient.analytics.activity(84),
    enabled: Boolean(user?.id),
  });

  const { data: achievementsRes } = useQuery({
    queryKey: ['analytics-achievements', user?.id],
    queryFn: () => apiClient.analytics.achievements(),
    enabled: Boolean(user?.id),
  });

  const freezeMutation = useMutation({
    mutationFn: () => apiClient.analytics.activateStreakFreeze(),
    onSuccess: (res) => {
      setFreezeNotice(
        `Streak Freeze applied (${res.data.currentStreak}d active · ${res.data.streakFreezes} left).`,
      );
      void queryClient.invalidateQueries({ queryKey: ['analytics-streak-status', user?.id] });
      void queryClient.invalidateQueries({ queryKey: ['analytics-dashboard', user?.id] });
    },
    onError: (err) => {
      setFreezeNotice(err instanceof Error ? err.message : 'Unable to activate streak freeze');
    },
  });

  const stats = dashboardRes?.data;
  const streak = streakRes?.data;
  const daily = dailyRes?.data;
  const topics = topicsRes?.data ?? [];
  const activity = activityRes?.data ?? [];
  const achievements = achievementsRes?.data ?? [];

  const easySolved = stats?.easySolved ?? 0;
  const mediumSolved = stats?.mediumSolved ?? 0;
  const hardSolved = stats?.hardSolved ?? 0;
  const totalSolved = stats?.totalSolved ?? 0;
  const diffScale = Math.max(totalSolved, 5);

  const isTeacher =
    user?.roles.includes(RoleName.TEACHER) ||
    user?.roles.includes(RoleName.INSTITUTION_ADMIN) ||
    user?.roles.includes(RoleName.PLATFORM_ADMIN);

  // Build 12 weeks x 7 days calendar grid aligned by weekday
  const activityByDate = new Map(activity.map((a) => [a.date, a.submissionsCount]));
  const frozenSet = new Set(streak?.frozenDates ?? []);
  const cells = Array.from({ length: 84 }, (_, idx) => {
    const d = new Date(Date.now() - (83 - idx) * 86_400_000);
    const iso = d.toISOString().slice(0, 10);
    return { date: iso, count: activityByDate.get(iso) ?? 0, isFrozen: frozenSet.has(iso) };
  });
  const weeks = Array.from({ length: 12 }, (_, w) => cells.slice(w * 7, w * 7 + 7));

  const quickTargets: Array<{ label: string; icon: IconName; path: string }> = [
    { label: 'Problems', icon: 'code', path: '/(tabs)/problems' },
    ...(isTeacher ? [{ label: 'Teacher Studio', icon: 'graduation' as const, path: '/teacher' }] : []),
    { label: 'Study Tracks', icon: 'compass', path: '/tracks' },
    { label: 'Classrooms', icon: 'school', path: '/classrooms' },
    { label: '1v1 Duels', icon: 'swords', path: '/duels' },
    { label: 'Assessments', icon: 'clipboard', path: '/assessments' },
    { label: 'Live Interviews', icon: 'video', path: '/interviews' },
  ];

  return (
    <Screen scroll maxWidth={1080}>
      {/* Compact Header Row */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Text style={styles.title}>Welcome back, {user?.name ?? 'Coder'}</Text>
          <View style={styles.rolesWrap}>
            {(user?.roles ?? []).map((role) => (
              <Badge key={role} label={role} size="sm" />
            ))}
          </View>
        </View>

        <View style={styles.headerPills}>
          {streak ? (
            <View style={styles.metaPill}>
              <Icon name="bolt" size={13} color={colors.warning} />
              <Text style={styles.metaPillText}>{streak.xp} XP</Text>
            </View>
          ) : null}
          {streak ? (
            <View style={styles.metaPill}>
              <Icon name="shield" size={13} color={colors.info} />
              <Text style={styles.metaPillText}>{streak.streakFreezes} Freezes</Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* Top Compact 4-Stat Strip */}
      <View style={styles.kpiStrip}>
        <View style={styles.kpiCell}>
          <Text style={styles.kpiLabel}>Solved</Text>
          <Text style={styles.kpiValue}>{totalSolved}</Text>
        </View>
        <View style={[styles.kpiCell, styles.kpiDivider]}>
          <Text style={styles.kpiLabel}>Acceptance</Text>
          <Text style={styles.kpiValue}>{stats?.acceptanceRate ?? 0}%</Text>
        </View>
        <View style={[styles.kpiCell, styles.kpiDivider]}>
          <Text style={styles.kpiLabel}>Current Streak</Text>
          <Text style={styles.kpiValue}>{stats?.currentStreak ?? 0}d</Text>
        </View>
        <View style={[styles.kpiCell, styles.kpiDivider]}>
          <Text style={styles.kpiLabel}>Best Streak</Text>
          <Text style={styles.kpiValue}>{stats?.longestStreak ?? 0}d</Text>
        </View>
      </View>

      {/* Row 1: Daily Challenge + Difficulty (Left) | 7x12 Heatmap (Right) */}
      <View style={[styles.twoCol, !isTwoCol && styles.colStack]}>
        <View style={styles.col}>
          {daily ? (
            <Card style={styles.dailyCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardEyebrow}>DAILY CHALLENGE · {daily.date}</Text>
                <Badge
                  label={daily.solvedToday ? 'Solved' : `+${daily.bonusXp} XP`}
                  tone={daily.solvedToday ? 'success' : 'warning'}
                  size="sm"
                />
              </View>
              <View style={styles.rowBetween}>
                <Text style={styles.dailyTitle} numberOfLines={1}>
                  {daily.problem.title}
                </Text>
                <Badge
                  label={daily.problem.difficulty}
                  tone={
                    daily.problem.difficulty === 'EASY'
                      ? 'success'
                      : daily.problem.difficulty === 'MEDIUM'
                        ? 'warning'
                        : 'danger'
                  }
                  size="sm"
                />
              </View>
              <Button
                size="sm"
                label={daily.solvedToday ? 'Review Daily Solution' : 'Solve Daily Challenge'}
                onPress={() =>
                  router.push({
                    pathname: '/editor/[problemId]',
                    params: { problemId: daily.problem.id },
                  })
                }
              />
            </Card>
          ) : null}

          <Card>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Difficulty Breakdown</Text>
              <Text style={styles.mutedMono}>{totalSolved} total</Text>
            </View>

            {/* Unified 3-Segment Ratio Track */}
            <View style={styles.segmentedTrack}>
              {easySolved > 0 ? (
                <View style={{ flex: easySolved, backgroundColor: colors.success }} />
              ) : null}
              {mediumSolved > 0 ? (
                <View style={{ flex: mediumSolved, backgroundColor: colors.warning }} />
              ) : null}
              {hardSolved > 0 ? (
                <View style={{ flex: hardSolved, backgroundColor: colors.danger }} />
              ) : null}
              {totalSolved < diffScale ? (
                <View style={{ flex: diffScale - totalSolved, backgroundColor: '#1E1E22' }} />
              ) : null}
            </View>

            <View style={styles.diffList}>
              <DifficultyRow
                label="Easy"
                count={easySolved}
                denominator={diffScale}
                dotColor={colors.success}
              />
              <DifficultyRow
                label="Medium"
                count={mediumSolved}
                denominator={diffScale}
                dotColor={colors.warning}
              />
              <DifficultyRow
                label="Hard"
                count={hardSolved}
                denominator={diffScale}
                dotColor={colors.danger}
              />
            </View>
          </Card>
        </View>

        <View style={styles.col}>
          <Card style={{ flex: 1 }}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Activity Heatmap</Text>
              <Text style={styles.mutedCaption}>Last 12 weeks</Text>
            </View>

            <View style={styles.calendarRow}>
              <View style={styles.weekdayLabels}>
                <Text style={styles.dayLabel}> </Text>
                <Text style={styles.dayLabel}>Mon</Text>
                <Text style={styles.dayLabel}> </Text>
                <Text style={styles.dayLabel}>Wed</Text>
                <Text style={styles.dayLabel}> </Text>
                <Text style={styles.dayLabel}>Fri</Text>
                <Text style={styles.dayLabel}> </Text>
              </View>
              <View style={styles.weeksGrid}>
                {weeks.map((week, wIdx) => (
                  <View key={wIdx} style={styles.weekCol}>
                    {week.map((cell) => (
                      <View
                        key={cell.date}
                        style={[
                          styles.heatCell,
                          { backgroundColor: heatColor(cell.count, cell.isFrozen) },
                        ]}
                      />
                    ))}
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.heatLegendRow}>
              <Text style={styles.mutedCaption}>Less</Text>
              {['#1E1E22', '#064E3B', '#047857', '#10B981'].map((c) => (
                <View key={c} style={[styles.legendCell, { backgroundColor: c }]} />
              ))}
              <Text style={styles.mutedCaption}>More</Text>
              <View style={[styles.legendCell, { backgroundColor: colors.info, marginLeft: 8 }]} />
              <Text style={styles.mutedCaption}>Frozen</Text>
            </View>

            {streak?.canFreezeYesterday ? (
              <View style={styles.freezeBar}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.freezeTitle}>Missed yesterday?</Text>
                  <Text style={styles.mutedCaption}>
                    Use 1 freeze ({streak.streakFreezes} left) to protect your streak.
                  </Text>
                </View>
                <Button
                  size="sm"
                  label="Freeze Yesterday"
                  variant="secondary"
                  onPress={() => freezeMutation.mutate()}
                  loading={freezeMutation.isPending}
                />
              </View>
            ) : null}

            {freezeNotice ? <Text style={styles.mutedCaption}>{freezeNotice}</Text> : null}
          </Card>
        </View>
      </View>

      {/* Row 2: Topic Performance (Left) | 2x2 Achievements Grid (Right) */}
      <View style={[styles.twoCol, !isTwoCol && styles.colStack]}>
        <View style={styles.col}>
          <Card>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Topic Performance</Text>
              <Text style={styles.mutedCaption}>{topics.length} active</Text>
            </View>

            {topics.length === 0 ? (
              <Text style={styles.mutedCaption}>
                Solve problems to populate your topic-wise breakdown.
              </Text>
            ) : (
              <View style={styles.topicList}>
                {topics.slice(0, 6).map((topic, idx) => (
                  <View
                    key={topic.tagId}
                    style={[styles.topicRow, idx > 0 && styles.topicRowDivider]}
                  >
                    <Text style={styles.topicName} numberOfLines={1}>
                      {topic.name}
                    </Text>
                    <View style={styles.topicMetrics}>
                      <View style={styles.topicMiniTrack}>
                        <View
                          style={[
                            styles.topicMiniFill,
                            { width: `${Math.min(100, Math.max(8, topic.acceptanceRate))}%` },
                          ]}
                        />
                      </View>
                      <Text style={styles.topicMeta}>
                        {topic.solvedCount} solved · {topic.acceptanceRate}%
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </Card>
        </View>

        <View style={styles.col}>
          <Card>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Achievements</Text>
              <Text style={styles.mutedMono}>
                {achievements.filter((a) => Boolean(a.unlockedAt)).length}/{achievements.length}
              </Text>
            </View>

            {achievements.length === 0 ? (
              <Text style={styles.mutedCaption}>
                Complete problems and contests to unlock milestones.
              </Text>
            ) : (
              <View style={styles.achGrid}>
                {achievements.map((ach) => {
                  const unlocked = Boolean(ach.unlockedAt);
                  return (
                    <View
                      key={ach.id}
                      style={[
                        styles.achCard,
                        unlocked ? styles.achUnlocked : styles.achLocked,
                      ]}
                    >
                      <View style={styles.rowBetween}>
                        <View style={styles.achIconBox}>
                          <Icon
                            name={achievementIcon(ach.code)}
                            size={15}
                            color={unlocked ? colors.success : colors.textMuted}
                          />
                        </View>
                        {unlocked ? <View style={styles.unlockedDot} /> : null}
                      </View>
                      <Text style={styles.achTitle}>{ach.title}</Text>
                      <Text style={styles.achDesc} numberOfLines={2}>
                        {ach.description}
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}
          </Card>
        </View>
      </View>

      {/* Compact Quick Jump Command Strip */}
      <View style={styles.quickStrip}>
        <Text style={styles.quickLabel}>QUICK JUMP</Text>
        <View style={styles.quickPills}>
          {quickTargets.map((item) => (
            <Pressable
              key={item.path}
              onPress={() => router.push(item.path as never)}
              accessibilityRole="button"
              accessibilityLabel={`Open ${item.label}`}
              style={(state) => [
                styles.quickPill,
                isHovered(state) && styles.quickPillHover,
              ]}
            >
              <Icon name={item.icon} size={13} color={colors.textSecondary} />
              <Text style={styles.quickPillText}>{item.label}</Text>
              <Icon name="arrowRight" size={11} color={colors.textMuted} />
            </Pressable>
          ))}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  headerLeft: {
    gap: 4,
  },
  title: {
    color: colors.text,
    ...typography.h1,
  },
  rolesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  headerPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 30,
    paddingHorizontal: 10,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  metaPillText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  kpiStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: Platform.OS === 'web' ? colors.surfaceMatte : colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderTopColor: colors.rimTop,
    borderRadius: radius.lg,
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? ({
          boxShadow:
            '0 14px 34px rgba(0, 0, 0, 0.52), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
        } as object)
      : {}),
  },
  kpiCell: {
    flex: 1,
    minWidth: 130,
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 4,
  },
  kpiDivider: {
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
  },
  kpiLabel: {
    color: colors.textMuted,
    ...typography.micro,
    textTransform: 'uppercase',
  },
  kpiValue: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  twoCol: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'stretch',
  },
  colStack: {
    flexDirection: 'column',
  },
  col: {
    flex: 1,
    minWidth: 0,
    gap: 12,
  },
  dailyCard: {
    borderColor: colors.borderBright,
  },
  cardEyebrow: {
    color: colors.textMuted,
    ...typography.micro,
    letterSpacing: 0.5,
  },
  dailyTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
    marginRight: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sectionTitle: {
    color: colors.text,
    ...typography.h3,
  },
  mutedCaption: {
    color: colors.textMuted,
    fontSize: 12,
  },
  mutedMono: {
    color: colors.textMuted,
    fontSize: 12,
    fontFamily: 'monospace',
    fontVariant: ['tabular-nums'],
  },
  segmentedTrack: {
    height: 6,
    flexDirection: 'row',
    borderRadius: radius.full,
    overflow: 'hidden',
    backgroundColor: '#1E1E22',
    gap: 2,
  },
  diffList: {
    gap: 8,
    marginTop: 4,
  },
  diffRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  diffLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
  },
  diffLabel: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  diffRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  miniTrack: {
    width: 96,
    height: 5,
    backgroundColor: '#1E1E22',
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  miniFill: {
    height: '100%',
    borderRadius: radius.full,
  },
  diffCount: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    minWidth: 20,
    textAlign: 'right',
  },
  calendarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  weekdayLabels: {
    gap: 4,
    justifyContent: 'space-between',
  },
  dayLabel: {
    color: colors.textMuted,
    fontSize: 10,
    height: 12,
    lineHeight: 12,
  },
  weeksGrid: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
  },
  weekCol: {
    gap: 4,
  },
  heatCell: {
    width: 12,
    height: 12,
    borderRadius: 2.5,
  },
  heatLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  legendCell: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  freezeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  freezeTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  topicList: {
    marginTop: 2,
  },
  topicRow: {
    height: 38,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  topicRowDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  topicName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  topicMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  topicMiniTrack: {
    width: 68,
    height: 4,
    backgroundColor: '#1E1E22',
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  topicMiniFill: {
    height: '100%',
    backgroundColor: colors.textSecondary,
    borderRadius: radius.full,
  },
  topicMeta: {
    color: colors.textSecondary,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    minWidth: 96,
    textAlign: 'right',
  },
  achGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  achCard: {
    flexBasis: '48%',
    flexGrow: 1,
    minWidth: 150,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: 12,
    gap: 4,
    borderWidth: 1,
  },
  achUnlocked: {
    borderColor: 'rgba(34, 197, 94, 0.35)',
  },
  achLocked: {
    borderColor: colors.border,
    opacity: 0.62,
  },
  achIconBox: {
    width: 26,
    height: 26,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unlockedDot: {
    width: 6,
    height: 6,
    borderRadius: radius.full,
    backgroundColor: colors.success,
  },
  achTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
  achDesc: {
    color: colors.textSecondary,
    fontSize: 11,
    lineHeight: 15,
  },
  quickStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  quickLabel: {
    color: colors.textMuted,
    ...typography.micro,
    marginRight: 4,
  },
  quickPills: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  quickPill: {
    height: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  quickPillHover: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.borderBright,
  },
  quickPillText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '500',
  },
});

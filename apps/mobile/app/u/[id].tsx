import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Badge } from '../../src/components/ui/Badge';
import { Card } from '../../src/components/ui/Card';
import { Screen } from '../../src/components/ui/Screen';
import { apiClient } from '../../src/lib/api';
import { colors, radius, spacing } from '../../src/theme/tokens';

function heatColor(count: number): string {
  if (count <= 0) return colors.surfaceAlt;
  if (count === 1) return '#064e3b';
  if (count <= 3) return '#047857';
  return '#10b981';
}

export default function PublicPortfolioScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const { data, isLoading, error } = useQuery({
    queryKey: ['public-portfolio', id],
    queryFn: () => apiClient.users.getPortfolio(id),
    enabled: Boolean(id),
  });

  const portfolio = data?.data;
  const activityByDate = new Map(
    (portfolio?.activity ?? []).map((a) => [a.date, a.submissionsCount]),
  );
  const last84Days = Array.from({ length: 84 }, (_, idx) => {
    const d = new Date(Date.now() - (83 - idx) * 86_400_000);
    const iso = d.toISOString().slice(0, 10);
    return { date: iso, count: activityByDate.get(iso) ?? 0 };
  });

  return (
    <Screen scroll>
      <Stack.Screen
        options={{
          headerShown: true,
          title: portfolio ? `${portfolio.name} — Portfolio` : 'Developer Portfolio',
        }}
      />

      {isLoading ? <ActivityIndicator color={colors.primary} /> : null}
      {error ? <Text style={styles.error}>Portfolio not found.</Text> : null}

      {portfolio ? (
        <>
          <Card>
            <View style={styles.headerRow}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.name}>{portfolio.name}</Text>
                <Text style={styles.meta}>
                  Member since {new Date(portfolio.createdAt).toLocaleDateString()}
                </Text>
                {portfolio.bio ? <Text style={styles.bio}>{portfolio.bio}</Text> : null}
              </View>
              <View style={styles.ratingBox}>
                <Text style={styles.ratingNumber}>{portfolio.rating}</Text>
                <Badge label={portfolio.rankTitle} tone="warning" />
                <Text style={styles.meta}>Max {portfolio.maxRating}</Text>
              </View>
            </View>
          </Card>

          <View style={styles.statsGrid}>
            <Card style={styles.statCard}>
              <Text style={styles.statVal}>{portfolio.stats.totalSolved}</Text>
              <Text style={styles.meta}>Total Solved</Text>
            </Card>
            <Card style={styles.statCard}>
              <Text style={styles.statVal}>{portfolio.stats.acceptanceRate}%</Text>
              <Text style={styles.meta}>Acceptance</Text>
            </Card>
            <Card style={styles.statCard}>
              <Text style={styles.statVal}>{portfolio.stats.currentStreak}d</Text>
              <Text style={styles.meta}>Streak</Text>
            </Card>
          </View>

          <Card>
            <Text style={styles.sectionTitle}>Difficulty Breakdown</Text>
            <Text style={styles.meta}>
              Easy: {portfolio.stats.easySolved} · Medium: {portfolio.stats.mediumSolved} · Hard:{' '}
              {portfolio.stats.hardSolved}
            </Text>
          </Card>

          <Card>
            <Text style={styles.sectionTitle}>Contest ELO Rating History</Text>
            {portfolio.ratingHistory.length === 0 ? (
              <Text style={styles.meta}>No rated contests completed yet.</Text>
            ) : (
              portfolio.ratingHistory.map((entry) => (
                <View key={entry.contestId} style={styles.historyRow}>
                  <Text style={styles.historyTitle}>{entry.contestTitle}</Text>
                  <Text
                    style={{
                      color: entry.ratingDelta >= 0 ? colors.success : colors.danger,
                      fontWeight: '700',
                    }}
                  >
                    {entry.ratingBefore} → {entry.ratingAfter} (
                    {entry.ratingDelta >= 0 ? `+${entry.ratingDelta}` : entry.ratingDelta})
                  </Text>
                </View>
              ))
            )}
          </Card>

          <Card>
            <Text style={styles.sectionTitle}>12-Week Activity Heatmap</Text>
            <View style={styles.heatmapGrid}>
              {last84Days.map((cell) => (
                <View
                  key={cell.date}
                  style={[styles.heatCell, { backgroundColor: heatColor(cell.count) }]}
                />
              ))}
            </View>
          </Card>

          <Card>
            <Text style={styles.sectionTitle}>Unlocked Achievements</Text>
            <View style={styles.achGrid}>
              {portfolio.achievements
                .filter((a) => Boolean(a.unlockedAt))
                .map((ach) => (
                  <View key={ach.id} style={styles.achItem}>
                    <Text style={styles.achIcon}>{ach.icon}</Text>
                    <Text style={styles.achTitle}>{ach.title}</Text>
                  </View>
                ))}
              {portfolio.achievements.filter((a) => Boolean(a.unlockedAt)).length === 0 ? (
                <Text style={styles.meta}>No badges unlocked yet.</Text>
              ) : null}
            </View>
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  name: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '800',
  },
  bio: {
    color: colors.text,
    fontSize: 14,
    marginTop: 4,
  },
  meta: {
    color: colors.textMuted,
    fontSize: 13,
  },
  ratingBox: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderBright,
    gap: 4,
  },
  ratingNumber: {
    color: colors.warning,
    fontSize: 24,
    fontWeight: '800',
  },
  statsGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
  },
  statVal: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  historyTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  heatmapGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  heatCell: {
    width: 14,
    height: 14,
    borderRadius: 3,
  },
  achGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  achItem: {
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    alignItems: 'center',
    gap: 4,
  },
  achIcon: {
    fontSize: 22,
  },
  achTitle: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  error: {
    color: colors.danger,
    fontSize: 14,
  },
});

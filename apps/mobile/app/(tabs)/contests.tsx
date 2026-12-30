import type { ContestStatus } from '@codearena/shared-types';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Badge } from '../../src/components/ui/Badge';
import { Card } from '../../src/components/ui/Card';
import { Screen } from '../../src/components/ui/Screen';
import { apiClient } from '../../src/lib/api';
import { colors, spacing } from '../../src/theme/tokens';

function statusTone(status: ContestStatus) {
  if (status === 'LIVE') return 'success';
  if (status === 'UPCOMING') return 'primary';
  return 'neutral';
}

export default function ContestsScreen() {
  const router = useRouter();
  const { data, isLoading, error } = useQuery({
    queryKey: ['contests'],
    queryFn: () => apiClient.contests.list(1, 20),
  });

  const contests = data?.data.items ?? [];

  return (
    <Screen scroll>
      <Text style={styles.heading}>Contests</Text>

      {isLoading ? <ActivityIndicator color={colors.primary} /> : null}
      {error ? <Text style={styles.errorText}>Failed to load contests.</Text> : null}

      {!isLoading && contests.length === 0 ? (
        <Card>
          <Text style={styles.muted}>No contests scheduled yet.</Text>
        </Card>
      ) : null}

      {contests.map((contest) => (
        <Pressable
          key={contest.id}
          onPress={() => router.push({ pathname: '/contests/[id]', params: { id: contest.id } })}
        >
          <Card>
            <View style={styles.row}>
              <Text style={styles.title}>{contest.title}</Text>
              <Badge label={contest.status} tone={statusTone(contest.status)} />
            </View>
            <Text style={styles.meta}>
              {new Date(contest.startsAt).toLocaleString()} · {contest.participantCount} participants
            </Text>
            {contest.isRegistered ? <Badge label="Registered" tone="success" /> : null}
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
  },
  meta: {
    color: colors.textMuted,
    fontSize: 13,
  },
  muted: {
    color: colors.textMuted,
    fontSize: 14,
  },
  errorText: {
    color: colors.danger,
    fontSize: 14,
  },
});

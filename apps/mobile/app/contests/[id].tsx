import { RoleName } from '@codearena/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Card } from '../../src/components/ui/Card';
import { Screen } from '../../src/components/ui/Screen';
import { apiClient } from '../../src/lib/api';
import { getSocket } from '../../src/lib/socket';
import { useAuthStore } from '../../src/stores/auth.store';
import { colors, spacing } from '../../src/theme/tokens';

export default function ContestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [eloStatus, setEloStatus] = useState<string | null>(null);
  const isStaff =
    user?.roles.includes(RoleName.TEACHER) || user?.roles.includes(RoleName.PLATFORM_ADMIN);

  const { data: contestRes, isLoading } = useQuery({
    queryKey: ['contest', id],
    queryFn: () => apiClient.contests.getById(id),
    enabled: Boolean(id),
  });

  const { data: leaderboardRes } = useQuery({
    queryKey: ['contest-leaderboard', id],
    queryFn: () => apiClient.contests.leaderboard(id),
    enabled: Boolean(id),
  });

  const registerMutation = useMutation({
    mutationFn: () => apiClient.contests.register(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['contest', id] });
      void queryClient.invalidateQueries({ queryKey: ['contests'] });
    },
  });

  const finalizeMutation = useMutation({
    mutationFn: () => apiClient.contests.finalizeRatings(id),
    onSuccess: (res) => {
      setEloStatus(`ELO ratings finalized for ${res.data.finalizedCount} participants.`);
    },
    onError: (err) => {
      setEloStatus(err instanceof Error ? err.message : 'Unable to finalize ratings');
    },
  });

  useEffect(() => {
    if (!id) return;
    const socket = getSocket();
    if (!socket) return;

    socket.emit('subscribe:contest', id);
    const handleLeaderboardUpdate = (payload: { contestId: string }) => {
      if (payload.contestId === id) {
        void queryClient.invalidateQueries({ queryKey: ['contest-leaderboard', id] });
      }
    };

    socket.on('contest:leaderboard', handleLeaderboardUpdate);
    return () => {
      socket.off('contest:leaderboard', handleLeaderboardUpdate);
    };
  }, [id, queryClient]);

  const contest = contestRes?.data;
  const leaderboard = leaderboardRes?.data ?? [];

  return (
    <Screen scroll>
      <Stack.Screen options={{ headerShown: true, title: contest?.title ?? 'Contest' }} />

      {isLoading ? <ActivityIndicator color={colors.primary} /> : null}

      {contest ? (
        <>
          <Card>
            <View style={styles.headerRow}>
              <Text style={styles.title}>{contest.title}</Text>
              <Badge label={contest.status} tone={contest.status === 'LIVE' ? 'success' : 'primary'} />
            </View>
            {contest.description ? <Text style={styles.body}>{contest.description}</Text> : null}
            <Text style={styles.meta}>
              Starts: {new Date(contest.startsAt).toLocaleString()}
              {'\n'}
              Ends: {new Date(contest.endsAt).toLocaleString()}
            </Text>

            {!contest.isRegistered && contest.status !== 'ENDED' ? (
              <Button
                label="Register Now"
                onPress={() => registerMutation.mutate()}
                loading={registerMutation.isPending}
              />
            ) : null}
            {isStaff && contest.status === 'ENDED' ? (
              <Button
                label="Finalize Contest ELO Ratings"
                variant="secondary"
                onPress={() => finalizeMutation.mutate()}
                loading={finalizeMutation.isPending}
              />
            ) : null}
            {eloStatus ? <Text style={styles.meta}>{eloStatus}</Text> : null}
          </Card>

          <Card>
            <Text style={styles.sectionTitle}>Problems</Text>
            {contest.problems.length === 0 ? (
              <Text style={styles.meta}>Problems will unlock when the contest starts.</Text>
            ) : (
              contest.problems.map((p) => (
                <Pressable
                  key={p.problemId}
                  onPress={() =>
                    router.push({ pathname: '/editor/[problemId]', params: { problemId: p.problemId } })
                  }
                  style={styles.rowItem}
                >
                  <Text style={styles.itemTitle}>{p.title}</Text>
                  <Text style={styles.meta}>{p.points} pts</Text>
                </Pressable>
              ))
            )}
          </Card>

          <Card>
            <Text style={styles.sectionTitle}>Leaderboard</Text>
            {leaderboard.length === 0 ? (
              <Text style={styles.meta}>No participants scored yet.</Text>
            ) : (
              leaderboard.slice(0, 20).map((entry) => (
                <View key={entry.userId} style={styles.rowItem}>
                  <Text style={styles.itemTitle}>
                    #{entry.rank} {entry.name}
                  </Text>
                  <Text style={styles.meta}>
                    {entry.score} pts · {entry.penaltyMinutes}m
                  </Text>
                </View>
              ))
            )}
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
    fontWeight: '600',
  },
  body: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 20,
  },
  meta: {
    color: colors.textMuted,
    fontSize: 13,
  },
  rowItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  itemTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
});

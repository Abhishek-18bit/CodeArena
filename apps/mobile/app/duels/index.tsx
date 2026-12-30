import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Card } from '../../src/components/ui/Card';
import { Screen } from '../../src/components/ui/Screen';
import { apiClient } from '../../src/lib/api';
import { colors } from '../../src/theme/tokens';

export default function DuelsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: duelsRes } = useQuery({
    queryKey: ['duels'],
    queryFn: () => apiClient.duels.list(),
  });

  const { data: problemsRes } = useQuery({
    queryKey: ['duel-problems'],
    queryFn: () => apiClient.problems.list({ limit: 5 }),
  });

  const createMutation = useMutation({
    mutationFn: (problemId: string) => apiClient.duels.create(problemId),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['duels'] });
      router.push({ pathname: '/editor/[problemId]', params: { problemId: res.data.problemId } });
    },
  });

  const joinMutation = useMutation({
    mutationFn: (duelId: string) => apiClient.duels.join(duelId),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['duels'] });
      router.push({ pathname: '/editor/[problemId]', params: { problemId: res.data.problemId } });
    },
  });

  const duels = duelsRes?.data ?? [];
  const firstProblem = problemsRes?.data.items[0];

  return (
    <Screen scroll>
      <Stack.Screen options={{ headerShown: true, title: '1v1 Coding Duels' }} />

      {firstProblem ? (
        <Button
          label={`Create 1v1 Duel (${firstProblem.title})`}
          onPress={() => createMutation.mutate(firstProblem.id)}
          loading={createMutation.isPending}
        />
      ) : null}

      {duels.length === 0 ? (
        <Card>
          <Text style={styles.muted}>No open duels right now. Create one to challenge a peer!</Text>
        </Card>
      ) : (
        duels.map((duel) => (
          <Card key={duel.id}>
            <View style={styles.row}>
              <Text style={styles.title}>{duel.problemTitle}</Text>
              <Badge
                label={duel.status}
                tone={duel.status === 'WAITING' ? 'primary' : 'success'}
              />
            </View>
            {duel.status === 'WAITING' ? (
              <Button
                label="Join & Start"
                variant="secondary"
                onPress={() => joinMutation.mutate(duel.id)}
                loading={joinMutation.isPending}
              />
            ) : null}
          </Card>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  muted: {
    color: colors.textMuted,
    fontSize: 14,
  },
});

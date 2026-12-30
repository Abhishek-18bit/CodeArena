import { Difficulty } from '@codearena/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Card } from '../../src/components/ui/Card';
import { Screen } from '../../src/components/ui/Screen';
import { apiClient } from '../../src/lib/api';
import { colors, radius, spacing } from '../../src/theme/tokens';

export default function ProblemDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ['problem', id],
    queryFn: () => apiClient.problems.getById(id),
    enabled: Boolean(id),
  });

  const problem = data?.data;

  const bookmarkMutation = useMutation({
    mutationFn: () =>
      problem?.isBookmarked
        ? apiClient.problems.unbookmark(problem.id)
        : apiClient.problems.bookmark(problem!.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['problem', id] });
      void queryClient.invalidateQueries({ queryKey: ['problems'] });
    },
  });

  return (
    <Screen scroll>
      <Stack.Screen options={{ headerShown: true, title: problem?.title ?? 'Problem' }} />

      {isLoading ? <ActivityIndicator color={colors.primary} /> : null}
      {error ? <Text style={styles.errorText}>Unable to load problem.</Text> : null}

      {problem ? (
        <>
          <View style={styles.header}>
            <Text style={styles.title}>{problem.title}</Text>
            <View style={styles.badges}>
              <Badge
                label={problem.difficulty}
                tone={problem.difficulty === Difficulty.EASY ? 'success' : 'warning'}
              />
              {problem.tags.map((tag) => (
                <Badge key={tag.id} label={tag.name} />
              ))}
            </View>
          </View>

          <Card>
            <Text style={styles.sectionTitle}>Problem Statement</Text>
            <Text style={styles.body}>{problem.description}</Text>
          </Card>

          {problem.constraints ? (
            <Card>
              <Text style={styles.sectionTitle}>Constraints</Text>
              <Text style={styles.mono}>{problem.constraints}</Text>
            </Card>
          ) : null}

          <Card>
            <Text style={styles.sectionTitle}>Sample Test Cases</Text>
            {problem.sampleTestCases.map((tc, idx) => (
              <View key={tc.id} style={styles.testCase}>
                <Text style={styles.tcLabel}>Sample #{idx + 1}</Text>
                <Text style={styles.mono}>Input:{'\n'}{tc.input}</Text>
                <Text style={styles.mono}>Output:{'\n'}{tc.expectedOutput}</Text>
              </View>
            ))}
          </Card>

          <Button
            label="Open Code Editor"
            onPress={() => router.push({ pathname: '/editor/[problemId]', params: { problemId: problem.id } })}
          />

          <Button
            label={problem.isBookmarked ? 'Remove Bookmark' : 'Bookmark Problem'}
            variant="secondary"
            onPress={() => bookmarkMutation.mutate()}
            loading={bookmarkMutation.isPending}
          />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  title: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '700',
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  body: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 22,
  },
  testCase: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: spacing.xs,
  },
  tcLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  mono: {
    color: colors.text,
    fontFamily: 'monospace',
    fontSize: 13,
  },
  errorText: {
    color: colors.danger,
    fontSize: 14,
  },
});

import { ApiClientError } from '@codearena/api-client';
import { RoleName } from '@codearena/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Card } from '../../src/components/ui/Card';
import { Input } from '../../src/components/ui/Input';
import { Screen } from '../../src/components/ui/Screen';
import { apiClient } from '../../src/lib/api';
import { useAuthStore } from '../../src/stores/auth.store';
import { colors, spacing } from '../../src/theme/tokens';

export default function ClassroomsScreen() {
  const user = useAuthStore((state) => state.user);
  const router = useRouter();
  const queryClient = useQueryClient();

  const isTeacher =
    user?.roles.includes(RoleName.TEACHER) ||
    user?.roles.includes(RoleName.INSTITUTION_ADMIN) ||
    user?.roles.includes(RoleName.PLATFORM_ADMIN);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { data: classroomsRes } = useQuery({
    queryKey: ['classrooms'],
    queryFn: () => apiClient.classrooms.listMine(),
  });

  const createMutation = useMutation({
    mutationFn: () => apiClient.classrooms.create({ name: name.trim(), description: description.trim() }),
    onSuccess: () => {
      setName('');
      setDescription('');
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ['classrooms'] });
    },
    onError: (err) => {
      setError(err instanceof ApiClientError ? err.message : 'Unable to create classroom');
    },
  });

  const joinMutation = useMutation({
    mutationFn: () => apiClient.classrooms.join(joinCode.trim().toUpperCase()),
    onSuccess: () => {
      setJoinCode('');
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ['classrooms'] });
    },
    onError: (err) => {
      setError(err instanceof ApiClientError ? err.message : 'Unable to join classroom');
    },
  });

  const classrooms = classroomsRes?.data ?? [];

  return (
    <Screen scroll>
      <Stack.Screen options={{ headerShown: true, title: 'Classrooms' }} />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {isTeacher ? (
        <Card>
          <Text style={styles.sectionTitle}>Create Classroom (Teacher)</Text>
          <Input label="Classroom Name" placeholder="CS101 - Data Structures" value={name} onChangeText={setName} />
          <Input label="Description" placeholder="Fall 2026 batch" value={description} onChangeText={setDescription} />
          <Button
            label="Create Classroom"
            onPress={() => createMutation.mutate()}
            loading={createMutation.isPending}
            disabled={name.trim().length < 2}
          />
        </Card>
      ) : (
        <Card>
          <Text style={styles.sectionTitle}>Join a Classroom (Student)</Text>
          <Input
            label="Join Code"
            placeholder="Enter 8-character code"
            autoCapitalize="characters"
            value={joinCode}
            onChangeText={setJoinCode}
          />
          <Button
            label="Join Classroom"
            onPress={() => joinMutation.mutate()}
            loading={joinMutation.isPending}
            disabled={joinCode.trim().length < 4}
          />
        </Card>
      )}

      {classrooms.length === 0 ? (
        <Card>
          <Text style={styles.muted}>No classrooms yet.</Text>
        </Card>
      ) : (
        classrooms.map((c) => (
          <Pressable
            key={c.id}
            onPress={() => router.push({ pathname: '/classrooms/[id]', params: { id: c.id } })}
          >
            <Card>
              <View style={styles.row}>
                <Text style={styles.title}>{c.name}</Text>
                <Badge label={`Code: ${c.joinCode}`} tone="primary" />
              </View>
              <Text style={styles.muted}>
                Teacher: {c.teacherName} · {c.studentCount} students · {c.assignmentCount} assignments
              </Text>
            </Card>
          </Pressable>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    color: colors.text,
    fontSize: 16,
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
  muted: {
    color: colors.textMuted,
    fontSize: 13,
  },
  error: {
    color: colors.danger,
    fontSize: 14,
  },
});

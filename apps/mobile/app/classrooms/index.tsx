import { ApiClientError } from '@codearena/api-client';
import { ClassroomJoinRequestStatus, RoleName } from '@codearena/shared-types';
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
  const [section, setSection] = useState('');
  const [description, setDescription] = useState('');
  const [requiresApproval, setRequiresApproval] = useState(false);

  const [joinCode, setJoinCode] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [joinSection, setJoinSection] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { data: classroomsRes } = useQuery({
    queryKey: ['classrooms'],
    queryFn: () => apiClient.classrooms.listMine(),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.classrooms.create({
        name: name.trim(),
        description: description.trim(),
        section: section.trim(),
        requiresApproval,
      }),
    onSuccess: (res) => {
      setName('');
      setSection('');
      setDescription('');
      setRequiresApproval(false);
      setError(null);
      setNotice(`Classroom created · Join code ${res.data.joinCode}`);
      void queryClient.invalidateQueries({ queryKey: ['classrooms'] });
    },
    onError: (err) => {
      setNotice(null);
      setError(err instanceof ApiClientError ? err.message : 'Unable to create classroom');
    },
  });

  const joinMutation = useMutation({
    mutationFn: () =>
      apiClient.classrooms.join({
        joinCode: joinCode.trim().toUpperCase(),
        rollNumber: rollNumber.trim(),
        section: joinSection.trim(),
      }),
    onSuccess: (res) => {
      setJoinCode('');
      setRollNumber('');
      setJoinSection('');
      setError(null);
      setNotice(
        res.data.myMembershipStatus === ClassroomJoinRequestStatus.PENDING
          ? `Join request sent for ${res.data.name} — waiting for teacher approval`
          : `Joined ${res.data.name}`,
      );
      void queryClient.invalidateQueries({ queryKey: ['classrooms'] });
    },
    onError: (err) => {
      setNotice(null);
      setError(err instanceof ApiClientError ? err.message : 'Unable to join classroom');
    },
  });

  const classrooms = classroomsRes?.data ?? [];

  return (
    <Screen scroll>
      <Stack.Screen options={{ headerShown: true, title: 'Classrooms' }} />

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {notice ? <Text style={styles.success}>{notice}</Text> : null}

      {isTeacher ? (
        <Card>
          <Text style={styles.sectionTitle}>Create Classroom (Teacher)</Text>
          <Input
            label="Classroom Name"
            placeholder="CS101 - Data Structures"
            value={name}
            onChangeText={setName}
          />
          <View style={styles.splitRow}>
            <View style={styles.splitCol}>
              <Input
                label="Section / Batch (optional)"
                placeholder="CSE-A · Sem 4"
                value={section}
                onChangeText={setSection}
              />
            </View>
            <View style={styles.splitCol}>
              <Input
                label="Description (optional)"
                placeholder="Fall 2026 lab cohort"
                value={description}
                onChangeText={setDescription}
              />
            </View>
          </View>
          <Pressable
            onPress={() => setRequiresApproval((prev) => !prev)}
            style={styles.toggleRow}
          >
            <Badge
              label={requiresApproval ? 'ON' : 'OFF'}
              tone={requiresApproval ? 'warning' : 'neutral'}
              size="sm"
            />
            <Text style={styles.toggleLabel}>
              Require teacher approval before students access class content
            </Text>
          </Pressable>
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
          <View style={styles.splitRow}>
            <View style={styles.splitCol}>
              <Input
                label="Roll Number (optional)"
                placeholder="21CSE042"
                value={rollNumber}
                onChangeText={setRollNumber}
              />
            </View>
            <View style={styles.splitCol}>
              <Input
                label="Section / Batch (optional)"
                placeholder="CSE-A"
                value={joinSection}
                onChangeText={setJoinSection}
              />
            </View>
          </View>
          <Button
            label="Request / Join Classroom"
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
        classrooms.map((c) => {
          const isPending = c.myMembershipStatus === ClassroomJoinRequestStatus.PENDING;
          return (
            <Pressable
              key={c.id}
              onPress={() => router.push({ pathname: '/classrooms/[id]', params: { id: c.id } })}
            >
              <Card>
                <View style={styles.row}>
                  <View style={styles.titleWrap}>
                    <Text style={styles.title}>{c.name}</Text>
                    {c.section ? <Badge label={c.section} tone="neutral" size="sm" /> : null}
                  </View>
                  <View style={styles.badgesRow}>
                    {isPending ? (
                      <Badge label="Pending Approval" tone="warning" size="sm" />
                    ) : null}
                    {c.requiresApproval && !isPending ? (
                      <Badge label="Approval Gate" tone="info" size="sm" />
                    ) : null}
                    {c.isJoinLocked ? <Badge label="Locked" tone="warning" size="sm" /> : null}
                    {!isPending ? (
                      <Badge label={`Code: ${c.joinCode}`} tone="primary" size="sm" />
                    ) : null}
                  </View>
                </View>
                <Text style={styles.muted}>
                  Teacher: {c.teacherName} · {c.studentCount} students · {c.assignmentCount}{' '}
                  assignments
                </Text>
              </Card>
            </Pressable>
          );
        })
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
  splitRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  splitCol: {
    flex: 1,
    minWidth: 180,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 4,
  },
  toggleLabel: {
    color: colors.textSecondary,
    fontSize: 13,
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
    flex: 1,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  title: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  muted: {
    color: colors.textMuted,
    fontSize: 13,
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

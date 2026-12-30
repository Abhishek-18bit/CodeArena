import { ApiClientError } from '@codearena/api-client';
import { Language } from '@codearena/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Card } from '../../src/components/ui/Card';
import { Input } from '../../src/components/ui/Input';
import { Screen } from '../../src/components/ui/Screen';
import { SUPPORTED_LANGUAGES } from '../../src/constants/editor';
import { apiClient } from '../../src/lib/api';
import { colors, radius, spacing } from '../../src/theme/tokens';

export default function InterviewsLobbyScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState<Language>(Language.CPP);
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { data: roomsRes } = useQuery({
    queryKey: ['my-interview-rooms'],
    queryFn: () => apiClient.interviews.list(),
  });

  const createMutation = useMutation({
    mutationFn: () => apiClient.interviews.create({ title: title.trim(), language }),
    onSuccess: (res) => {
      setTitle('');
      void queryClient.invalidateQueries({ queryKey: ['my-interview-rooms'] });
      router.push(`/interviews/${res.data.code}` as never);
    },
    onError: (err) => {
      setError(err instanceof ApiClientError ? err.message : 'Unable to create interview room');
    },
  });

  const rooms = roomsRes?.data ?? [];

  return (
    <Screen scroll>
      <Stack.Screen options={{ headerShown: true, title: 'Live 1-on-1 Interview Rooms' }} />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Card>
        <Text style={styles.sectionTitle}>Create Live Interview Session</Text>
        <Input
          label="Session Title"
          placeholder="e.g. Senior Backend Live Screen — Candidate Name"
          value={title}
          onChangeText={setTitle}
        />
        <View style={styles.langRow}>
          {SUPPORTED_LANGUAGES.map((l) => (
            <Pressable
              key={l.id}
              onPress={() => setLanguage(l.id)}
              style={[styles.pill, language === l.id && styles.pillActive]}
            >
              <Text style={[styles.pillText, language === l.id && styles.pillTextActive]}>
                {l.label}
              </Text>
            </Pressable>
          ))}
        </View>
        <Button
          label="Create & Enter Room"
          onPress={() => createMutation.mutate()}
          loading={createMutation.isPending}
          disabled={title.trim().length < 2}
        />
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Join Existing Interview Room</Text>
        <Input
          label="Room Code"
          placeholder="Enter 8-char room code (e.g. A1B2C3D4)"
          value={joinCode}
          onChangeText={setJoinCode}
          autoCapitalize="characters"
        />
        <Button
          label="Join Room"
          variant="secondary"
          disabled={joinCode.trim().length < 4}
          onPress={() => router.push(`/interviews/${joinCode.trim().toUpperCase()}` as never)}
        />
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Your Hosted Sessions ({rooms.length})</Text>
        {rooms.length === 0 ? (
          <Text style={styles.muted}>No hosted interview sessions yet.</Text>
        ) : (
          rooms.map((r) => (
            <Pressable
              key={r.id}
              onPress={() => router.push(`/interviews/${r.code}` as never)}
              style={styles.roomRow}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.roomTitle}>{r.title}</Text>
                <Text style={styles.muted}>
                  Code: {r.code} · {r.language.toUpperCase()}
                </Text>
              </View>
              <Badge label={r.status} tone={r.status === 'ACTIVE' ? 'success' : 'neutral'} />
            </Pressable>
          ))
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  langRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  pill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  pillText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  pillTextActive: {
    color: '#0A0A0B',
    fontWeight: '700',
  },
  roomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  roomTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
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

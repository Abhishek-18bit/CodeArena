import { ApiClientError } from '@codearena/api-client';
import { Language } from '@codearena/shared-types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { CodeEditor } from '../../src/components/editor/CodeEditor';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Card } from '../../src/components/ui/Card';
import { Screen } from '../../src/components/ui/Screen';
import { SUPPORTED_LANGUAGES } from '../../src/constants/editor';
import { apiClient } from '../../src/lib/api';
import { getSocket } from '../../src/lib/socket';
import { useAuthStore } from '../../src/stores/auth.store';
import { colors, radius, spacing } from '../../src/theme/tokens';

export default function LiveInterviewRoomScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { width } = useWindowDimensions();
  const isWide = width >= 960;
  const userId = useAuthStore((s) => s.user?.id);
  const queryClient = useQueryClient();

  const [language, setLanguage] = useState<Language>(Language.CPP);
  const [sourceCode, setSourceCode] = useState('');
  const [notes, setNotes] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [initialized, setInitialized] = useState(false);

  const { data: roomRes, isLoading, error } = useQuery({
    queryKey: ['interview-room', code],
    queryFn: () => apiClient.interviews.getByCode(code),
    enabled: Boolean(code),
  });

  const room = roomRes?.data;

  useEffect(() => {
    if (!room || initialized) return;
    setLanguage(room.language);
    setSourceCode(room.sourceCode);
    setNotes(room.notes ?? '');
    setInitialized(true);
  }, [room, initialized]);

  useEffect(() => {
    if (!code) return;
    const socket = getSocket();
    if (!socket) return;

    socket.emit('subscribe:interview', code);
    const onSync = (payload: {
      code: string;
      language: Language;
      sourceCode: string;
      senderId: string;
    }) => {
      if (payload.senderId === userId) return;
      setLanguage(payload.language);
      setSourceCode(payload.sourceCode);
    };

    socket.on('interview:code_sync', onSync);
    return () => {
      socket.off('interview:code_sync', onSync);
    };
  }, [code, userId]);

  function broadcastCode(nextLang: Language, nextSource: string) {
    const socket = getSocket();
    if (socket?.connected && code) {
      socket.emit('interview:code_sync', {
        code,
        language: nextLang,
        sourceCode: nextSource,
      });
    }
  }

  function handleCodeChange(nextSource: string) {
    setSourceCode(nextSource);
    broadcastCode(language, nextSource);
  }

  function handleLanguageChange(nextLang: Language) {
    setLanguage(nextLang);
    broadcastCode(nextLang, sourceCode);
  }

  async function handleSaveState() {
    if (!room) return;
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      await apiClient.interviews.update(room.code, {
        language,
        sourceCode,
        ...(room.isHost ? { notes } : {}),
      });
      setStatusMsg('Interview snapshot & notes saved');
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Unable to save session');
    }
  }

  async function handleEndSession() {
    if (!room) return;
    setErrorMsg(null);
    try {
      await apiClient.interviews.end(room.code);
      setStatusMsg('Session ended');
      void queryClient.invalidateQueries({ queryKey: ['interview-room', code] });
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Unable to end session');
    }
  }

  return (
    <Screen scroll>
      <Stack.Screen
        options={{
          headerShown: true,
          title: room ? `${room.title} (${room.code})` : 'Live Interview Room',
        }}
      />

      {isLoading ? <ActivityIndicator color={colors.primary} /> : null}
      {error ? <Text style={styles.error}>Interview room not found.</Text> : null}
      {statusMsg ? <Text style={styles.success}>{statusMsg}</Text> : null}
      {errorMsg ? <Text style={styles.error}>{errorMsg}</Text> : null}

      {room ? (
        <View style={[styles.layout, isWide && styles.layoutWide]}>
          <View style={styles.editorCol}>
            <Card>
              <View style={styles.headerRow}>
                <View>
                  <Text style={styles.title}>{room.title}</Text>
                  <Text style={styles.muted}>
                    Room Code: {room.code} · Host: {room.hostName}
                  </Text>
                </View>
                <Badge label={room.status} tone={room.status === 'ACTIVE' ? 'success' : 'neutral'} />
              </View>

              <View style={styles.langRow}>
                {SUPPORTED_LANGUAGES.map((l) => (
                  <Pressable
                    key={l.id}
                    onPress={() => handleLanguageChange(l.id)}
                    style={[styles.pill, language === l.id && styles.pillActive]}
                  >
                    <Text style={[styles.pillText, language === l.id && styles.pillTextActive]}>
                      {l.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <CodeEditor
                language={language}
                value={sourceCode}
                theme="dark"
                fontSize={14}
                height={420}
                onChange={handleCodeChange}
              />

              <View style={styles.actionsRow}>
                <View style={{ flex: 1 }}>
                  <Button
                    label="Save Collaborative Snapshot"
                    onPress={handleSaveState}
                    disabled={room.status !== 'ACTIVE'}
                  />
                </View>
                {room.isHost && room.status === 'ACTIVE' ? (
                  <View style={{ flex: 1 }}>
                    <Button label="End Interview" variant="danger" onPress={handleEndSession} />
                  </View>
                ) : null}
              </View>
            </Card>
          </View>

          {room.isHost ? (
            <View style={styles.notesCol}>
              <Card>
                <Text style={styles.title}>Interviewer Private Notes & Rubric</Text>
                <Text style={styles.muted}>Only visible to the host ({room.hostName}).</Text>
                <TextInput
                  multiline
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Record problem solving approach, edge-case handling, communication score..."
                  placeholderTextColor={colors.textMuted}
                  style={styles.notesInput}
                />
                <Button label="Save Private Notes" variant="secondary" onPress={handleSaveState} />
              </Card>
            </View>
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  layout: {
    gap: spacing.md,
  },
  layoutWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  editorCol: {
    flex: 2,
  },
  notesCol: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  muted: {
    color: colors.textMuted,
    fontSize: 12,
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
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  notesInput: {
    minHeight: 340,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    color: colors.text,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  success: {
    color: colors.success,
    fontSize: 13,
    fontWeight: '600',
  },
  error: {
    color: colors.danger,
    fontSize: 14,
  },
});

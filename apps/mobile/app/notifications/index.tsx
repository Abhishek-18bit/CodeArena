import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Badge } from '../../src/components/ui/Badge';
import { Card } from '../../src/components/ui/Card';
import { Screen } from '../../src/components/ui/Screen';
import { apiClient } from '../../src/lib/api';
import { getSocket } from '../../src/lib/socket';
import { colors } from '../../src/theme/tokens';

export default function NotificationsScreen() {
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => apiClient.notifications.list(1, 30),
  });

  const readMutation = useMutation({
    mutationFn: (id: string) => apiClient.notifications.markRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleNew = () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    };
    socket.on('notification:new', handleNew);
    return () => {
      socket.off('notification:new', handleNew);
    };
  }, [queryClient]);

  const items = data?.data.items ?? [];

  return (
    <Screen scroll>
      <Stack.Screen options={{ headerShown: true, title: 'Notifications' }} />

      {items.length === 0 ? (
        <Card>
          <Text style={styles.muted}>No notifications yet.</Text>
        </Card>
      ) : (
        items.map((n) => (
          <Pressable key={n.id} onPress={() => !n.readAt && readMutation.mutate(n.id)}>
            <Card>
              <View style={styles.row}>
                <Text style={styles.title}>{n.title}</Text>
                {!n.readAt ? <Badge label="New" tone="primary" /> : null}
              </View>
              <Text style={styles.body}>{n.body}</Text>
              <Text style={styles.muted}>{new Date(n.createdAt).toLocaleString()}</Text>
            </Card>
          </Pressable>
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
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
  },
  body: {
    color: colors.text,
    fontSize: 14,
  },
  muted: {
    color: colors.textMuted,
    fontSize: 12,
  },
});

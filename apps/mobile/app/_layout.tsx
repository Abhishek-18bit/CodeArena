import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { AppShell } from '../src/components/layout/AppShell';
import { useAuthStore } from '../src/stores/auth.store';
import { installWebScrollbarStyles } from '../src/theme/scrollbar';
import { colors } from '../src/theme/tokens';

function AuthGate() {
  const { accessToken, isHydrated, hydrate } = useAuthStore();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!isHydrated) return;

    const segmentList = segments as string[];
    const rawSeg0 = segmentList[0];
    const inAuthGroup = rawSeg0 === '(auth)';
    const isLandingRoute =
      segmentList.length === 0 || rawSeg0 === 'index' || rawSeg0 === 'landing';
    const isPublicRoute = rawSeg0 === 'u' || isLandingRoute;
    if (!accessToken && !inAuthGroup && !isPublicRoute) {
      router.replace('/(auth)/login');
    } else if (accessToken && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [accessToken, isHydrated, segments, router]);

  if (!isHydrated) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <AppShell>
      <Stack
        screenOptions={{
          headerShown: false,
          headerStyle: (Platform.OS === 'web'
            ? {
                backgroundColor: colors.surface,
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
                height: 54,
              }
            : {
                backgroundColor: colors.surface,
              }) as { backgroundColor: string },
          headerTintColor: colors.text,
          headerTitleStyle: {
            fontSize: 15,
            fontWeight: '700',
            color: colors.text,
          },
          headerShadowVisible: false,
          contentStyle: {
            backgroundColor: colors.bg,
          },
        }}
      />
    </AppShell>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient());

  useEffect(() => {
    installWebScrollbarStyles();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="light" />
      <AuthGate />
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
  },
});

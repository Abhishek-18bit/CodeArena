import { Tabs, useRouter } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Icon } from '../../src/components/ui/Icons';
import { useAuthStore } from '../../src/stores/auth.store';
import { colors, radius, spacing } from '../../src/theme/tokens';

function isHovered(state: unknown): boolean {
  return Boolean((state as { hovered?: boolean }).hovered);
}

export default function TabsLayout() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const user = useAuthStore((s) => s.user);
  const webWidth =
    Platform.OS === 'web' && typeof window !== 'undefined' ? window.innerWidth : width;
  const isDesktop = Platform.OS === 'web' && Math.max(width, webWidth) >= 960;

  return (
    <Tabs
      screenOptions={{
        headerStyle: {
          backgroundColor: colors.surface,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
          height: 54,
        },
        headerTitleStyle: {
          fontSize: 15,
          fontWeight: '700',
          color: colors.text,
        },
        headerTintColor: colors.text,
        headerRight: () => (
          <View style={styles.headerRight}>
            {user?.rating !== undefined ? (
              <View style={styles.ratingBadge}>
                <Text style={styles.ratingText}>ELO {user.rating}</Text>
              </View>
            ) : null}
            <Pressable
              onPress={() => router.push('/notifications')}
              accessibilityRole="button"
              accessibilityLabel="Notifications"
              style={(state) => [styles.bellBtn, isHovered(state) && styles.bellBtnHover]}
            >
              <Icon name="bell" size={18} color={colors.textSecondary} />
            </Pressable>
          </View>
        ),
        tabBarStyle: isDesktop
          ? { display: 'none' }
          : {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
            },
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textMuted,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color }) => <Icon name="dashboard" size={18} color={color} />,
        }}
      />
      <Tabs.Screen
        name="problems"
        options={{
          title: 'Problems',
          tabBarIcon: ({ color }) => <Icon name="code" size={18} color={color} />,
        }}
      />
      <Tabs.Screen
        name="contests"
        options={{
          title: 'Contests',
          tabBarIcon: ({ color }) => <Icon name="trophy" size={18} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color }) => <Icon name="user" size={18} color={color} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginRight: 16,
  },
  ratingBadge: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderBright,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  ratingText: {
    color: colors.warning,
    fontSize: 11,
    fontWeight: '700',
  },
  bellBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  bellBtnHover: {
    borderColor: colors.borderBright,
  },
});

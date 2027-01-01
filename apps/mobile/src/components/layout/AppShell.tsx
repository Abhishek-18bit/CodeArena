import { RoleName } from '@codearena/shared-types';
import { usePathname, useRouter } from 'expo-router';
import { useEffect, useId, useState, type ReactNode } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useAuthStore } from '../../stores/auth.store';
import { colors, radius, spacing } from '../../theme/tokens';
import { Icon, type IconName } from '../ui/Icons';

const SIDEBAR_STORAGE_KEY = 'codearena.sidebar.collapsed';
const EXPANDED_WIDTH = 240;
const COLLAPSED_WIDTH = 68;
const AMBER_ACCENT = '#F59E0B';

interface NavLink {
  label: string;
  icon: IconName;
  path: string;
}

interface NavGroup {
  title: string;
  items: NavLink[];
}

function getPressableState(state: unknown): { hovered: boolean; focused: boolean } {
  const s = state as { hovered?: boolean; focused?: boolean };
  return {
    hovered: Boolean(s.hovered),
    focused: Boolean(s.focused),
  };
}

function getInitials(name?: string | null): string {
  if (!name) return 'CA';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CA';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatPrimaryRole(roles?: RoleName[]): string {
  if (!roles || roles.length === 0) return 'Member';
  if (roles.includes(RoleName.PLATFORM_ADMIN)) return 'Platform Admin';
  if (roles.includes(RoleName.INSTITUTION_ADMIN)) return 'Institution Admin';
  if (roles.includes(RoleName.TEACHER)) return 'Teacher';
  if (roles.includes(RoleName.RECRUITER)) return 'Recruiter';
  if (roles.includes(RoleName.DEVELOPER)) return 'Developer';
  return 'Student';
}

function isRouteActive(pathname: string, itemPath: string): boolean {
  const normalizedPath = itemPath.replace('/(tabs)', '') || '/';
  return normalizedPath === '/'
    ? pathname === '/' || pathname === '/index'
    : pathname.startsWith(normalizedPath);
}

/** Subtle glossy obsidian contour background clipped inside the desktop sidebar. */
function SidebarMetallicLayer() {
  const rawId = useId();
  const uid = `sb${rawId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

  if (Platform.OS !== 'web') return null;

  const blurId = `${uid}-blur`;
  const body1Id = `${uid}-body1`;
  const body2Id = `${uid}-body2`;
  const rimId = `${uid}-rim`;

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
        zIndex: 0,
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(ellipse 115% 32% at 18% 0%, rgba(255,255,255,0.038), transparent 68%), radial-gradient(ellipse 95% 28% at 90% 96%, rgba(245,158,11,0.024), transparent 66%)',
        }}
      />
      <svg
        viewBox="0 0 240 900"
        preserveAspectRatio="xMidYMid slice"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          display: 'block',
          opacity: 0.72,
        }}
      >
        <defs>
          <filter id={blurId} x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="10" />
          </filter>
          <linearGradient id={body1Id} x1="0%" y1="0%" x2="100%" y2="85%">
            <stop offset="0%" stopColor="#09090B" stopOpacity="0" />
            <stop offset="42%" stopColor="#1B1B20" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#09090B" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={body2Id} x1="100%" y1="15%" x2="0%" y2="95%">
            <stop offset="0%" stopColor="#0B0B0D" stopOpacity="0" />
            <stop offset="52%" stopColor="#19191F" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#09090B" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="45%" stopColor="#E4E4E7" stopOpacity="0.16" />
            <stop offset="72%" stopColor="#FFFFFF" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Subtle upper sculptural fold */}
        <path
          d="M -45 145 C 45 215, 165 180, 285 305"
          fill="none"
          stroke={`url(#${body1Id})`}
          strokeWidth="120"
          filter={`url(#${blurId})`}
        />
        <path
          d="M -30 92 C 58 158, 175 128, 275 248"
          fill="none"
          stroke={`url(#${rimId})`}
          strokeWidth="1.2"
        />

        {/* Subtle lower metallic contour behind account dock */}
        <path
          d="M -55 780 C 35 645, 155 685, 295 545"
          fill="none"
          stroke={`url(#${body2Id})`}
          strokeWidth="135"
          filter={`url(#${blurId})`}
        />
        <path
          d="M -40 726 C 48 594, 165 636, 285 498"
          fill="none"
          stroke={`url(#${rimId})`}
          strokeWidth="1.15"
        />
      </svg>
    </div>
  );
}

/** Precision monochrome CodeArena emblem with restrained amber spark. */
function BrandMark() {
  if (Platform.OS !== 'web') {
    return (
      <View style={styles.brandBadge}>
        <Text style={styles.brandFallbackText}>CA</Text>
      </View>
    );
  }

  return (
    <View style={styles.brandBadge}>
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        style={{ display: 'block' }}
      >
        <path
          d="M9 6.5 4 12l5 5.5"
          stroke="#F4F4F6"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M15 6.5 20 12l-5 5.5"
          stroke="#A1A1AA"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polygon points="12,9.2 14.3,12 12,14.8 9.7,12" fill={AMBER_ACCENT} />
      </svg>
    </View>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    try {
      const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved === 'true') setCollapsed(true);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
        } catch {
          // Ignore storage access errors
        }
      }
      return next;
    });
  };

  const webWidth =
    Platform.OS === 'web' && typeof window !== 'undefined' ? window.innerWidth : width;
  const isDesktop = Platform.OS === 'web' && Math.max(width, webWidth) >= 960;

  const hideShell =
    !accessToken ||
    pathname === '/landing' ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/editor/') ||
    (pathname.startsWith('/interviews/') && pathname !== '/interviews') ||
    pathname.startsWith('/u/');

  if (!isDesktop || hideShell) {
    return <View style={styles.passthrough}>{children}</View>;
  }

  const isTeacherOrAdmin =
    user?.roles.includes(RoleName.TEACHER) ||
    user?.roles.includes(RoleName.INSTITUTION_ADMIN) ||
    user?.roles.includes(RoleName.PLATFORM_ADMIN);

  const navGroups: NavGroup[] = [
    {
      title: 'PRACTICE',
      items: [
        { label: 'Dashboard', icon: 'dashboard', path: '/(tabs)' },
        { label: 'Problems', icon: 'code', path: '/(tabs)/problems' },
        { label: 'Contests', icon: 'trophy', path: '/(tabs)/contests' },
        { label: 'Study Tracks', icon: 'compass', path: '/tracks' },
      ],
    },
    {
      title: 'ARENA & COHORTS',
      items: [
        { label: 'Classrooms', icon: 'school', path: '/classrooms' },
        { label: '1v1 Duels', icon: 'swords', path: '/duels' },
        { label: 'Assessments', icon: 'clipboard', path: '/assessments' },
        { label: 'Live Interviews', icon: 'video', path: '/interviews' },
        ...(isTeacherOrAdmin
          ? [{ label: 'Teacher Studio', icon: 'graduation' as const, path: '/teacher' }]
          : []),
      ],
    },
    {
      title: 'ACCOUNT',
      items: [
        { label: 'Notifications', icon: 'bell', path: '/notifications' },
        { label: 'Profile', icon: 'user', path: '/profile' },
        ...(user?.id
          ? [
              {
                label: 'Public Portfolio',
                icon: 'globe' as const,
                path: `/u/${user.handle || user.id}`,
              },
            ]
          : []),
      ],
    },
  ];

  const profileActive = isRouteActive(pathname, '/(tabs)/profile');

  return (
    <View style={styles.desktopShell}>
      <View
        style={[
          styles.sidebar,
          collapsed ? styles.sidebarCollapsed : styles.sidebarExpanded,
        ]}
      >
        <SidebarMetallicLayer />

        <View style={styles.sidebarInner}>
          {/* Brand Header & Collapse Control */}
          <View style={[styles.brandHeader, collapsed && styles.brandHeaderCollapsed]}>
            <Pressable
              onPress={() => router.navigate('/(tabs)' as never)}
              accessibilityRole="button"
              accessibilityLabel="CodeArena Dashboard"
              {...(Platform.OS === 'web'
                ? ({ title: 'CodeArena — Go to Dashboard' } as object)
                : {})}
              style={(state) => {
                const { hovered, focused } = getPressableState(state);
                return [
                  styles.brandLink,
                  collapsed && styles.brandLinkCollapsed,
                  hovered && styles.brandLinkHover,
                  focused && styles.focusRing,
                ];
              }}
            >
              <BrandMark />
              {!collapsed ? (
                <View style={styles.brandCopy}>
                  <Text style={styles.brandTitle}>CodeArena</Text>
                  <Text style={styles.brandSub} numberOfLines={1}>
                    Practice · Compete · Get Hired
                  </Text>
                </View>
              ) : null}
            </Pressable>

            <Pressable
              onPress={toggleCollapsed}
              accessibilityRole="button"
              accessibilityLabel={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              {...(Platform.OS === 'web'
                ? ({ title: collapsed ? 'Expand sidebar' : 'Collapse sidebar' } as object)
                : {})}
              style={(state) => {
                const { hovered, focused } = getPressableState(state);
                return [
                  styles.collapseBtn,
                  hovered && styles.collapseBtnHover,
                  focused && styles.focusRing,
                ];
              }}
            >
              <Icon
                name={collapsed ? 'chevronRight' : 'panelLeft'}
                size={14}
                color={colors.textSecondary}
              />
            </Pressable>
          </View>

          {/* Grouped Navigation */}
          <ScrollView
            style={styles.navScroll}
            contentContainerStyle={styles.navScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {navGroups.map((group, groupIdx) => (
              <View key={group.title} style={styles.navGroup}>
                {!collapsed ? (
                  <Text style={styles.groupLabel}>{group.title}</Text>
                ) : groupIdx > 0 ? (
                  <View style={styles.collapsedDivider} />
                ) : null}

                <View style={styles.groupItems}>
                  {group.items.map((item) => {
                    const active = isRouteActive(pathname, item.path);

                    return (
                      <Pressable
                        key={item.path}
                        onPress={() => router.navigate(item.path as never)}
                        accessibilityRole="button"
                        accessibilityLabel={item.label}
                        accessibilityState={{ selected: active }}
                        {...(Platform.OS === 'web' ? ({ title: item.label } as object) : {})}
                        style={(state) => {
                          const { hovered, focused } = getPressableState(state);
                          return [
                            styles.navItem,
                            collapsed && styles.navItemCollapsed,
                            hovered && !active && styles.navItemHover,
                            active && styles.navItemActive,
                            state.pressed && !active && styles.navItemPressed,
                            focused && styles.focusRing,
                          ];
                        }}
                      >
                        {active ? <View style={styles.activeAccentRail} /> : null}
                        <View style={styles.iconSlot}>
                          <Icon
                            name={item.icon}
                            size={15.5}
                            color={active ? AMBER_ACCENT : colors.textMuted}
                          />
                        </View>
                        {!collapsed ? (
                          <Text
                            numberOfLines={1}
                            style={[styles.navText, active && styles.navTextActive]}
                          >
                            {item.label}
                          </Text>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </ScrollView>

          {/* Polished User Profile Dock */}
          {user ? (
            <View style={styles.profileDock}>
              <Pressable
                onPress={() => router.navigate('/profile' as never)}
                accessibilityRole="button"
                accessibilityLabel={`${user.name} Profile`}
                {...(Platform.OS === 'web'
                  ? ({
                      title: `${user.name} (${formatPrimaryRole(user.roles)})`,
                    } as object)
                  : {})}
                style={(state) => {
                  const { hovered, focused } = getPressableState(state);
                  return [
                    styles.profileCard,
                    collapsed && styles.profileCardCollapsed,
                    hovered && !profileActive && styles.profileCardHover,
                    profileActive && styles.profileCardActive,
                    focused && styles.focusRing,
                  ];
                }}
              >
                <View style={styles.avatarWrap}>
                  <Text style={styles.avatarInitials}>{getInitials(user.name)}</Text>
                  <View style={styles.avatarDot} />
                </View>

                {!collapsed ? (
                  <>
                    <View style={styles.profileMeta}>
                      <Text style={styles.profileName} numberOfLines={1}>
                        {user.name}
                      </Text>
                      <View style={styles.profileSubRow}>
                        <Text style={styles.profileRole} numberOfLines={1}>
                          {formatPrimaryRole(user.roles)}
                        </Text>
                        {user.rating !== undefined ? (
                          <Text style={styles.profileRating}>· ELO {user.rating}</Text>
                        ) : null}
                      </View>
                    </View>
                    <Icon name="chevronRight" size={13} color={colors.textMuted} />
                  </>
                ) : null}
              </Pressable>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.mainArea}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  passthrough: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  desktopShell: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.bg,
    minHeight: '100%',
  },
  sidebar: {
    flexShrink: 0,
    backgroundColor: '#0A0A0D',
    borderRightWidth: 1,
    borderRightColor: colors.border,
    position: 'relative',
    zIndex: 2,
    ...(Platform.OS === 'web'
      ? ({
          backgroundImage:
            'linear-gradient(180deg, rgba(16, 16, 20, 0.96) 0%, rgba(9, 9, 12, 0.97) 55%, rgba(14, 14, 18, 0.96) 100%)',
          boxShadow:
            '6px 0 32px rgba(0, 0, 0, 0.62), inset -1px 0 0 rgba(255, 255, 255, 0.03)',
          overflow: 'hidden',
          transition: 'width 180ms ease, min-width 180ms ease',
        } as object)
      : {}),
  },
  sidebarExpanded: {
    width: EXPANDED_WIDTH,
    minWidth: EXPANDED_WIDTH,
  },
  sidebarCollapsed: {
    width: COLLAPSED_WIDTH,
    minWidth: COLLAPSED_WIDTH,
  },
  sidebarInner: {
    flex: 1,
    position: 'relative',
    zIndex: 1,
    paddingTop: 14,
    paddingBottom: 12,
    paddingHorizontal: 10,
  },
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingBottom: 14,
    paddingHorizontal: 2,
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.07)',
  },
  brandHeaderCollapsed: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 0,
  },
  brandLink: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 3,
    paddingHorizontal: 4,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
    ...(Platform.OS === 'web'
      ? ({
          cursor: 'pointer',
          outlineStyle: 'none',
          transition: 'background-color 150ms ease, border-color 150ms ease',
        } as object)
      : {}),
  },
  brandLinkCollapsed: {
    flex: 0,
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  brandLinkHover: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
  },
  brandBadge: {
    width: 28,
    height: 28,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#16161B',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    flexShrink: 0,
    ...(Platform.OS === 'web'
      ? ({
          backgroundImage: 'linear-gradient(180deg, #212127 0%, #141418 100%)',
          boxShadow:
            'inset 0 1px 0 rgba(255, 255, 255, 0.10), 0 3px 10px rgba(0, 0, 0, 0.45)',
        } as object)
      : {}),
  },
  brandFallbackText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '800',
  },
  brandCopy: {
    flex: 1,
    minWidth: 0,
  },
  brandTitle: {
    color: colors.text,
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.35,
    lineHeight: 19,
  },
  brandSub: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '500',
    letterSpacing: 0.15,
    marginTop: 1,
  },
  collapseBtn: {
    width: 26,
    height: 26,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: 'transparent',
    flexShrink: 0,
    ...(Platform.OS === 'web'
      ? ({
          cursor: 'pointer',
          outlineStyle: 'none',
          transition: 'background-color 150ms ease, border-color 150ms ease',
        } as object)
      : {}),
  },
  collapseBtnHover: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderColor: 'rgba(255, 255, 255, 0.09)',
  },
  navScroll: {
    flex: 1,
  },
  navScrollContent: {
    gap: 12,
    paddingBottom: 12,
  },
  navGroup: {
    gap: 4,
  },
  groupLabel: {
    color: '#63636E',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    paddingHorizontal: 10,
    marginBottom: 2,
  },
  collapsedDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    marginHorizontal: 10,
    marginVertical: 4,
  },
  groupItems: {
    gap: 2,
  },
  navItem: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
    ...(Platform.OS === 'web'
      ? ({
          cursor: 'pointer',
          outlineStyle: 'none',
          transition:
            'background-color 150ms ease, border-color 150ms ease, opacity 120ms ease',
        } as object)
      : {}),
  },
  navItemCollapsed: {
    justifyContent: 'center',
    paddingHorizontal: 0,
    width: 44,
    alignSelf: 'center',
  },
  navItemHover: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderColor: 'rgba(255, 255, 255, 0.07)',
  },
  navItemPressed: {
    opacity: 0.85,
  },
  navItemActive: {
    backgroundColor: '#1B1B20',
    borderColor: 'rgba(255, 255, 255, 0.14)',
    ...(Platform.OS === 'web'
      ? ({
          backgroundImage:
            'linear-gradient(180deg, rgba(38, 38, 45, 0.92) 0%, rgba(23, 23, 28, 0.96) 100%)',
          boxShadow:
            'inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 4px 12px rgba(0, 0, 0, 0.42)',
        } as object)
      : {}),
  },
  activeAccentRail: {
    position: 'absolute',
    left: 2,
    top: 8,
    bottom: 8,
    width: 2.5,
    borderRadius: radius.full,
    backgroundColor: AMBER_ACCENT,
  },
  iconSlot: {
    width: 18,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  navText: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  navTextActive: {
    color: colors.text,
    fontWeight: '600',
  },
  focusRing: {
    borderColor: 'rgba(245, 158, 11, 0.55)',
    backgroundColor: 'rgba(245, 158, 11, 0.05)',
  },
  profileDock: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.07)',
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
    backgroundColor: 'rgba(22, 22, 27, 0.72)',
    ...(Platform.OS === 'web'
      ? ({
          cursor: 'pointer',
          outlineStyle: 'none',
          transition: 'background-color 150ms ease, border-color 150ms ease',
        } as object)
      : {}),
  },
  profileCardCollapsed: {
    justifyContent: 'center',
    paddingHorizontal: 0,
    width: 44,
    height: 44,
    alignSelf: 'center',
  },
  profileCardHover: {
    backgroundColor: 'rgba(30, 30, 36, 0.88)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  profileCardActive: {
    backgroundColor: '#1B1B20',
    borderColor: 'rgba(245, 158, 11, 0.32)',
  },
  avatarWrap: {
    position: 'relative',
    width: 30,
    height: 30,
    borderRadius: radius.full,
    backgroundColor: '#23232A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarInitials: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  avatarDot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 8,
    height: 8,
    borderRadius: radius.full,
    backgroundColor: AMBER_ACCENT,
    borderWidth: 1.5,
    borderColor: '#0A0A0D',
  },
  profileMeta: {
    flex: 1,
    minWidth: 0,
  },
  profileName: {
    color: colors.text,
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 16,
  },
  profileSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 1,
  },
  profileRole: {
    color: colors.textMuted,
    fontSize: 10.5,
    fontWeight: '500',
  },
  profileRating: {
    color: AMBER_ACCENT,
    fontSize: 10.5,
    fontWeight: '600',
    ...(Platform.OS === 'web' ? ({ fontVariantNumeric: 'tabular-nums' } as object) : {}),
  },
  mainArea: {
    flex: 1,
    minWidth: 0,
  },
});

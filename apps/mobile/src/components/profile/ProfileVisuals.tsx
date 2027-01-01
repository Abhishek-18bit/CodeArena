import { ApiClientError } from '@codearena/api-client';
import {
  Language,
  type AchievementItem,
  type DailyActivityItem,
  type HandleAvailabilityResponse,
  type RatingHistoryEntry,
  type UserProfile,
} from '@codearena/shared-types';
import { HANDLE_REGEX, RESERVED_HANDLES } from '@codearena/validation';
import { useEffect, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { apiClient } from '../../lib/api';
import { colors, radius, spacing } from '../../theme/tokens';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Icon, type IconName } from '../ui/Icons';

export const LANGUAGE_OPTIONS: Array<{ value: Language; label: string }> = [
  { value: Language.CPP, label: 'C++' },
  { value: Language.PYTHON, label: 'Python' },
  { value: Language.JAVA, label: 'Java' },
  { value: Language.JAVASCRIPT, label: 'JavaScript' },
  { value: Language.TYPESCRIPT, label: 'TypeScript' },
  { value: Language.GO, label: 'Go' },
  { value: Language.RUST, label: 'Rust' },
  { value: Language.SQL, label: 'SQL' },
];

function isHovered(state: unknown): boolean {
  return Boolean((state as { hovered?: boolean }).hovered);
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'CA';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

export function AvatarRing({
  name,
  avatarUrl,
  size = 64,
  accent = 'emerald',
}: {
  name: string;
  avatarUrl?: string | null;
  size?: number;
  accent?: 'emerald' | 'amber';
}) {
  const ringColor = accent === 'amber' ? 'rgba(245, 158, 11, 0.45)' : 'rgba(34, 197, 94, 0.40)';
  const innerSize = size - 6;

  return (
    <View
      style={[
        styles.avatarOuter,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: ringColor,
        },
      ]}
    >
      {avatarUrl ? (
        <Image
          source={{ uri: avatarUrl }}
          style={{ width: innerSize, height: innerSize, borderRadius: innerSize / 2 }}
        />
      ) : (
        <View
          style={[
            styles.avatarFallback,
            { width: innerSize, height: innerSize, borderRadius: innerSize / 2 },
          ]}
        >
          <Text style={[styles.avatarInitials, { fontSize: Math.round(size * 0.34) }]}>
            {getInitials(name)}
          </Text>
        </View>
      )}
    </View>
  );
}

export function EloSparkline({
  rating,
  ratingHistory,
  width = 112,
  height = 30,
}: {
  rating: number;
  ratingHistory: RatingHistoryEntry[];
  width?: number;
  height?: number;
}) {
  const values =
    ratingHistory.length >= 2
      ? [ratingHistory[0]!.ratingBefore, ...ratingHistory.map((r) => r.ratingAfter)]
      : ratingHistory.length === 1
        ? [ratingHistory[0]!.ratingBefore, ratingHistory[0]!.ratingAfter]
        : [rating - 18, rating - 8, rating - 12, rating + 4, rating];

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(max - min, 1);

  if (Platform.OS !== 'web') {
    return (
      <View style={[styles.nativeSparkWrap, { width, height }]}>
        {values.slice(-6).map((v, idx) => {
          const h = Math.max(4, Math.round(((v - min) / range) * (height - 4)));
          return <View key={idx} style={[styles.nativeSparkBar, { height: h }]} />;
        })}
      </View>
    );
  }

  const pad = 3;
  const pts = values.map((v, idx) => {
    const x = pad + (idx / Math.max(values.length - 1, 1)) * (width - pad * 2);
    const y = height - pad - ((v - min) / range) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const lastX = pad + (width - pad * 2);
  const lastY =
    height - pad - ((values[values.length - 1]! - min) / range) * (height - pad * 2);
  const areaPoints = `${pad},${height} ${pts.join(' ')} ${lastX},${height}`;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ display: 'block' }}>
      <defs>
        <linearGradient id="caEloGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(34, 197, 94, 0.34)" />
          <stop offset="100%" stopColor="rgba(34, 197, 94, 0)" />
        </linearGradient>
      </defs>
      <polygon points={areaPoints} fill="url(#caEloGrad)" />
      <polyline
        points={pts.join(' ')}
        fill="none"
        stroke="#22C55E"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={lastX} cy={lastY} r="2.5" fill="#22C55E" />
    </svg>
  );
}

function heatCellColor(count: number): string {
  if (count <= 0) return '#1E1E22';
  if (count === 1) return '#064E3B';
  if (count <= 3) return '#047857';
  return '#10B981';
}

export function ActivityHeatmapCard({
  activity,
  compact = false,
}: {
  activity: DailyActivityItem[];
  compact?: boolean;
}) {
  const byDate = new Map<string, number>();
  for (const item of activity) {
    byDate.set(item.date.slice(0, 10), item.submissionsCount);
  }

  const weeks = 12;
  const totalDays = weeks * 7;
  const today = new Date();
  const columns: Array<Array<{ key: string; count: number }>> = [];
  let activeDays = 0;

  for (let w = 0; w < weeks; w++) {
    const col: Array<{ key: string; count: number }> = [];
    for (let d = 0; d < 7; d++) {
      const offset = totalDays - 1 - (w * 7 + d);
      const dt = new Date(today);
      dt.setDate(today.getDate() - offset);
      const key = dt.toISOString().slice(0, 10);
      const count = byDate.get(key) ?? 0;
      if (count > 0) activeDays += 1;
      col.push({ key, count });
    }
    columns.push(col);
  }

  const cellSize = compact ? 10 : 12;

  return (
    <Card>
      <View style={styles.sectionHeader}>
        <View style={styles.titleRow}>
          <Icon name="flame" size={14} color={colors.success} />
          <Text style={styles.cardTitle}>12-Week Activity</Text>
        </View>
        <Text style={styles.metaText}>{activeDays} active days</Text>
      </View>

      <View style={styles.heatmapScroll}>
        <View style={styles.heatmapGrid}>
          {columns.map((col, wIdx) => (
            <View key={wIdx} style={styles.heatmapCol}>
              {col.map((cell) => (
                <View
                  key={cell.key}
                  style={[
                    styles.heatmapCell,
                    {
                      width: cellSize,
                      height: cellSize,
                      backgroundColor: heatCellColor(cell.count),
                    },
                  ]}
                />
              ))}
            </View>
          ))}
        </View>
      </View>

      <View style={styles.legendRow}>
        <Text style={styles.legendLabel}>Less</Text>
        {['#1E1E22', '#064E3B', '#047857', '#10B981'].map((bg) => (
          <View key={bg} style={[styles.legendDot, { backgroundColor: bg }]} />
        ))}
        <Text style={styles.legendLabel}>More</Text>
      </View>
    </Card>
  );
}

export function DifficultyBreakdownCard({
  easy,
  medium,
  hard,
  totalSolved,
}: {
  easy: number;
  medium: number;
  hard: number;
  totalSolved: number;
}) {
  const denom = Math.max(totalSolved, 1);
  const easyPct = Math.round((easy / denom) * 100);
  const mediumPct = Math.round((medium / denom) * 100);
  const hardPct = Math.round((hard / denom) * 100);

  const rows = [
    { label: 'Easy', count: easy, pct: easyPct, color: colors.success },
    { label: 'Medium', count: medium, pct: mediumPct, color: colors.warning },
    { label: 'Hard', count: hard, pct: hardPct, color: colors.danger },
  ];

  return (
    <Card>
      <View style={styles.sectionHeader}>
        <View style={styles.titleRow}>
          <Icon name="target" size={14} color={colors.textSecondary} />
          <Text style={styles.cardTitle}>Difficulty Breakdown</Text>
        </View>
        <Text style={styles.metaStrong}>{totalSolved} solved</Text>
      </View>

      <View style={styles.segmentedTrack}>
        {totalSolved > 0 ? (
          <>
            {easy > 0 ? (
              <View style={{ flex: easy, backgroundColor: colors.success, height: 6 }} />
            ) : null}
            {medium > 0 ? (
              <View style={{ flex: medium, backgroundColor: colors.warning, height: 6 }} />
            ) : null}
            {hard > 0 ? (
              <View style={{ flex: hard, backgroundColor: colors.danger, height: 6 }} />
            ) : null}
          </>
        ) : (
          <View style={{ flex: 1, backgroundColor: '#1E1E22', height: 6 }} />
        )}
      </View>

      <View style={styles.diffList}>
        {rows.map((row) => (
          <View key={row.label} style={styles.diffRow}>
            <View style={styles.diffLabelGroup}>
              <View style={[styles.diffDot, { backgroundColor: row.color }]} />
              <Text style={styles.diffLabel}>{row.label}</Text>
            </View>
            <View style={styles.diffBarWrap}>
              <View style={styles.diffTrack}>
                <View
                  style={[
                    styles.diffFill,
                    {
                      width: `${totalSolved > 0 ? Math.max(row.pct, row.count > 0 ? 8 : 0) : 0}%`,
                      backgroundColor: row.color,
                    },
                  ]}
                />
              </View>
            </View>
            <Text style={styles.diffCount}>{row.count}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

function achievementIcon(code: string): IconName {
  const c = code.toLowerCase();
  if (c.includes('streak') || c.includes('fire')) return 'flame';
  if (c.includes('first') || c.includes('blood')) return 'bolt';
  if (c.includes('contest') || c.includes('arena') || c.includes('rank')) return 'trophy';
  if (c.includes('solver') || c.includes('problem')) return 'target';
  return 'award';
}

export function AchievementsGridCard({
  achievements,
  title = 'Achievements',
}: {
  achievements: AchievementItem[];
  title?: string;
}) {
  const items = achievements.slice(0, 4);
  const unlockedCount = achievements.filter((a) => Boolean(a.unlockedAt)).length;

  return (
    <Card>
      <View style={styles.sectionHeader}>
        <View style={styles.titleRow}>
          <Icon name="award" size={14} color={colors.warning} />
          <Text style={styles.cardTitle}>{title}</Text>
        </View>
        <Badge
          label={`${unlockedCount}/${achievements.length || 0}`}
          tone={unlockedCount > 0 ? 'success' : 'neutral'}
          size="sm"
        />
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.metaText}>
            Solve problems and join contests to unlock achievements.
          </Text>
        </View>
      ) : (
        <View style={styles.achGrid}>
          {items.map((ach) => {
            const unlocked = Boolean(ach.unlockedAt);
            return (
              <View
                key={ach.id}
                style={[styles.achTile, unlocked && styles.achTileUnlocked]}
              >
                <View style={styles.achTop}>
                  <Icon
                    name={achievementIcon(ach.code)}
                    size={16}
                    color={unlocked ? colors.success : colors.textMuted}
                  />
                  {unlocked ? <View style={styles.achUnlockedDot} /> : null}
                </View>
                <Text style={[styles.achTitle, !unlocked && styles.achMutedText]} numberOfLines={1}>
                  {ach.title}
                </Text>
                <Text style={styles.achDesc} numberOfLines={2}>
                  {ach.description}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </Card>
  );
}

export function LanguagePills({
  value,
  onChange,
}: {
  value?: Language | null;
  onChange: (lang: Language | null) => void;
}) {
  return (
    <View style={styles.langWrap}>
      <Text style={styles.fieldLabel}>Preferred Coding Language</Text>
      <View style={styles.pillsRow}>
        {LANGUAGE_OPTIONS.map((opt) => {
          const active = value === opt.value;
          return (
            <Pressable
              key={opt.value}
              onPress={() => onChange(active ? null : opt.value)}
              accessibilityRole="button"
              accessibilityLabel={`Select ${opt.label}`}
              style={(state) => [
                styles.langPill,
                active && styles.langPillActive,
                !active && isHovered(state) && styles.langPillHover,
              ]}
            >
              <Text style={[styles.langPillText, active && styles.langPillTextActive]}>
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function HandleClaimCard({
  user,
  onHandleUpdated,
}: {
  user: UserProfile;
  onHandleUpdated: (updated: UserProfile, msg: string) => void;
}) {
  const [rawInput, setRawInput] = useState(user.handle ?? '');
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [availability, setAvailability] = useState<HandleAvailabilityResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setRawInput(user.handle ?? '');
  }, [user.handle]);

  const normalized = rawInput.trim().toLowerCase();
  const isCurrent = Boolean(user.handle && normalized === user.handle.toLowerCase());

  const cooldownMs = 30 * 86_400_000;
  const nextEligibleAt = user.handleUpdatedAt
    ? new Date(new Date(user.handleUpdatedAt).getTime() + cooldownMs)
    : null;
  const inCooldown = Boolean(nextEligibleAt && nextEligibleAt.getTime() > Date.now());
  const remainingDays =
    nextEligibleAt && inCooldown
      ? Math.ceil((nextEligibleAt.getTime() - Date.now()) / 86_400_000)
      : 0;

  useEffect(() => {
    setErrorMsg(null);
    if (!normalized) {
      setAvailability(null);
      setChecking(false);
      return;
    }
    if (isCurrent) {
      setAvailability({ handle: normalized, available: false, reason: 'SAME_AS_CURRENT' });
      setChecking(false);
      return;
    }
    if (!HANDLE_REGEX.test(normalized)) {
      setAvailability({ handle: normalized, available: false, reason: 'INVALID_FORMAT' });
      setChecking(false);
      return;
    }
    if (RESERVED_HANDLES.has(normalized)) {
      setAvailability({ handle: normalized, available: false, reason: 'RESERVED' });
      setChecking(false);
      return;
    }

    let cancelled = false;
    setChecking(true);
    const timer = setTimeout(() => {
      apiClient.users
        .checkHandle(normalized)
        .then((res) => {
          if (!cancelled) setAvailability(res.data);
        })
        .catch(() => {
          if (!cancelled) setAvailability(null);
        })
        .finally(() => {
          if (!cancelled) setChecking(false);
        });
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isCurrent, normalized]);

  async function handleSave() {
    if (!normalized || !availability?.available || inCooldown || saving) return;
    setErrorMsg(null);
    setSaving(true);
    try {
      const res = await apiClient.users.updateHandle(normalized);
      setAvailability({ handle: normalized, available: false, reason: 'SAME_AS_CURRENT' });
      onHandleUpdated(res.data, `Public handle set to @${normalized}`);
    } catch (err) {
      if (err instanceof ApiClientError) setErrorMsg(err.message);
      else setErrorMsg('Unable to update handle right now.');
    } finally {
      setSaving(false);
    }
  }

  const fullPreviewBase =
    Platform.OS === 'web' && typeof window !== 'undefined'
      ? `${window.location.origin}/u/`
      : '/u/';

  let pillLabel: string | null = null;
  let pillTone: 'success' | 'danger' | 'neutral' = 'neutral';
  if (checking) {
    pillLabel = 'Checking...';
    pillTone = 'neutral';
  } else if (availability) {
    if (availability.available) {
      pillLabel = 'Available';
      pillTone = 'success';
    } else if (availability.reason === 'TAKEN') {
      pillLabel = 'Already taken';
      pillTone = 'danger';
    } else if (availability.reason === 'RESERVED') {
      pillLabel = 'Reserved';
      pillTone = 'danger';
    } else if (availability.reason === 'SAME_AS_CURRENT') {
      pillLabel = 'Current handle';
      pillTone = 'neutral';
    } else {
      pillLabel = 'Invalid format (3–20 chars, a-z, 0-9, _ or -)';
      pillTone = 'neutral';
    }
  }

  const canSubmit = Boolean(normalized && availability?.available && !checking && !inCooldown);

  return (
    <View style={styles.handleBox}>
      <View style={styles.sectionHeader}>
        <Text style={styles.fieldLabel}>Custom Public Handle</Text>
        {pillLabel ? <Badge label={pillLabel} tone={pillTone} size="sm" /> : null}
      </View>

      <View style={styles.handleInputWrap}>
        <Text style={styles.handlePrefix}>/u/</Text>
        <TextInput
          value={rawInput}
          onChangeText={(text) => setRawInput(text.toLowerCase().replace(/\s+/g, ''))}
          placeholder="your-handle"
          placeholderTextColor={colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={24}
          editable={!inCooldown}
          style={styles.handleInput}
        />
      </View>

      <Text style={styles.metaText} numberOfLines={1}>
        {normalized
          ? `Link: ${fullPreviewBase}${normalized}`
          : 'Type 3–20 letters, numbers, _ or - above to check availability.'}
      </Text>

      {errorMsg ? <Text style={styles.handleError}>{errorMsg}</Text> : null}

      {inCooldown && nextEligibleAt ? (
        <Text style={styles.metaText}>
          Handle changes have a 30-day cooldown. Next change available in {remainingDays} day
          {remainingDays === 1 ? '' : 's'} ({nextEligibleAt.toLocaleDateString()}).
        </Text>
      ) : (
        <Button
          label={user.handle ? 'Update Handle' : 'Claim Handle'}
          variant="secondary"
          size="sm"
          onPress={handleSave}
          loading={saving}
          disabled={!canSubmit}
        />
      )}
    </View>
  );
}

export function SubtleSignOutButton({
  label = 'Sign Out',
  onPress,
  loading = false,
}: {
  label?: string;
  onPress: () => void;
  loading?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={(state) => [
        styles.signOutBtn,
        isHovered(state) && styles.signOutHover,
        state.pressed && styles.pressed,
      ]}
    >
      <Text style={styles.signOutText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  avatarOuter: {
    borderWidth: 1.5,
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0A0A0B',
  },
  avatarFallback: {
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    color: colors.text,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  nativeSparkWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
  },
  nativeSparkBar: {
    flex: 1,
    borderRadius: 2,
    backgroundColor: colors.success,
    opacity: 0.85,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  metaText: {
    color: colors.textMuted,
    fontSize: 12,
  },
  metaStrong: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  heatmapScroll: {
    overflow: 'hidden',
  },
  heatmapGrid: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    gap: 3,
    justifyContent: 'space-between',
  },
  heatmapCol: {
    gap: 3,
  },
  heatmapCell: {
    borderRadius: 2.5,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    marginTop: 2,
  },
  legendLabel: {
    color: colors.textMuted,
    fontSize: 10.5,
    marginHorizontal: 2,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 2,
  },
  segmentedTrack: {
    flexDirection: 'row',
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: '#1E1E22',
    gap: 1,
  },
  diffList: {
    gap: 10,
    marginTop: 4,
  },
  diffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  diffLabelGroup: {
    width: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  diffDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  diffLabel: {
    color: colors.textSecondary,
    fontSize: 12.5,
    fontWeight: '500',
  },
  diffBarWrap: {
    flex: 1,
  },
  diffTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: '#1E1E22',
    overflow: 'hidden',
  },
  diffFill: {
    height: 5,
    borderRadius: 3,
  },
  diffCount: {
    width: 28,
    textAlign: 'right',
    color: colors.text,
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  emptyBox: {
    paddingVertical: 14,
  },
  achGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  achTile: {
    flexGrow: 1,
    flexBasis: '46%',
    minWidth: 140,
    backgroundColor: '#18181B',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 5,
    opacity: 0.68,
  },
  achTileUnlocked: {
    opacity: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  achTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  achUnlockedDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.success,
  },
  achTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  achMutedText: {
    color: colors.textSecondary,
  },
  achDesc: {
    color: colors.textMuted,
    fontSize: 11.5,
    lineHeight: 16,
  },
  langWrap: {
    gap: 6,
  },
  fieldLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  langPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  langPillHover: {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.borderBright,
  },
  langPillActive: {
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderColor: 'rgba(245, 158, 11, 0.5)',
  },
  langPillText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  langPillTextActive: {
    color: '#FBBF24',
  },
  signOutBtn: {
    height: 38,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#27272A',
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  handleBox: {
    gap: 8,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: colors.border,
  },
  handleInputWrap: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderBright,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 10,
    gap: 2,
  },
  handlePrefix: {
    color: colors.textMuted,
    fontSize: 12.5,
    fontWeight: '500',
    flexShrink: 1,
  },
  handleInput: {
    flex: 1,
    minWidth: 90,
    color: colors.text,
    fontSize: 13.5,
    fontWeight: '600',
    paddingVertical: 6,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  handleError: {
    color: '#FCA5A5',
    fontSize: 12,
  },
  signOutHover: {
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderColor: 'rgba(239, 68, 68, 0.38)',
  },
  signOutText: {
    color: '#FCA5A5',
    fontSize: 13,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.8,
  },
});

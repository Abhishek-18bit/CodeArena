import type {
  AchievementItem,
  DailyActivityItem,
  RatingHistoryEntry,
} from '@codearena/shared-types';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../theme/tokens';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
import { Icon } from '../ui/Icons';

export function MiniGlyph({
  type,
  size = 15,
  color = colors.textSecondary,
}: {
  type: 'github' | 'linkedin' | 'share' | 'pdf' | 'edit' | 'copy' | 'check' | 'chart';
  size?: number;
  color?: string;
}) {
  if (Platform.OS !== 'web') {
    const map = {
      github: 'GH',
      linkedin: 'in',
      share: '↗',
      pdf: '⎙',
      edit: '✎',
      copy: '⧉',
      check: '✓',
      chart: '∿',
    };
    return <Text style={{ color, fontSize: Math.max(10, size - 3), fontWeight: '700' }}>{map[type]}</Text>;
  }

  const strokeProps = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth: 1.85,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    style: { display: 'block', flexShrink: 0 },
  };

  switch (type) {
    case 'github':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill={color} style={{ display: 'block', flexShrink: 0 }}>
          <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.69-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.02 11.02 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.06.78 2.13 0 1.54-.01 2.78-.01 3.16 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill={color} style={{ display: 'block', flexShrink: 0 }}>
          <path d="M4.98 3.5a2.49 2.49 0 1 1 0 4.98 2.49 2.49 0 0 1 0-4.98ZM3 9h4v12H3V9Zm7 0h3.8v1.64h.05c.53-1 1.83-2.06 3.77-2.06 4.03 0 4.78 2.65 4.78 6.1V21h-4v-5.59c0-1.33-.02-3.05-1.86-3.05-1.86 0-2.14 1.45-2.14 2.95V21h-4V9Z" />
        </svg>
      );
    case 'share':
      return (
        <svg {...strokeProps}>
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <path d="m8.6 13.5 6.8 4" />
          <path d="m15.4 6.5-6.8 4" />
        </svg>
      );
    case 'pdf':
      return (
        <svg {...strokeProps}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
          <path d="M14 2v6h6" />
          <path d="M8 13h8" />
          <path d="M8 17h5" />
        </svg>
      );
    case 'edit':
      return (
        <svg {...strokeProps}>
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
      );
    case 'copy':
      return (
        <svg {...strokeProps}>
          <rect x="9" y="9" width="13" height="13" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      );
    case 'check':
      return (
        <svg {...strokeProps}>
          <path d="m5 12 5 5L20 7" />
        </svg>
      );
    case 'chart':
      return (
        <svg {...strokeProps}>
          <path d="M3 3v18h18" />
          <path d="m7 14 4-4 4 3 5-6" />
        </svg>
      );
  }
}

export function RankEmblem({ rankTitle, size = 56 }: { rankTitle: string; size?: number }) {
  const tone =
    rankTitle === 'Grandmaster'
      ? { top: '#FDE68A', mid: '#F59E0B', bot: '#B45309', glow: 'rgba(245, 158, 11, 0.35)' }
      : rankTitle === 'Expert' || rankTitle === 'Candidate Master'
        ? { top: '#E0F2FE', mid: '#38BDF8', bot: '#0284C7', glow: 'rgba(56, 189, 248, 0.32)' }
        : rankTitle === 'Specialist'
          ? { top: '#A7F3D0', mid: '#10B981', bot: '#047857', glow: 'rgba(16, 185, 129, 0.32)' }
          : { top: '#FCD34D', mid: '#F59E0B', bot: '#92400E', glow: 'rgba(245, 158, 11, 0.30)' };

  if (Platform.OS !== 'web') {
    return (
      <View style={[styles.nativeEmblem, { width: size, height: size, borderColor: tone.mid }]}>
        <Icon name="award" size={Math.round(size * 0.45)} color={tone.mid} />
      </View>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      style={{ display: 'block', filter: `drop-shadow(0 6px 16px ${tone.glow})` }}
    >
      <defs>
        <linearGradient id={`caRankHex-${rankTitle}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={tone.top} />
          <stop offset="50%" stopColor={tone.mid} />
          <stop offset="100%" stopColor={tone.bot} />
        </linearGradient>
      </defs>
      <polygon
        points="32,4 54,16 54,40 32,58 10,40 10,16"
        fill={`url(#caRankHex-${rankTitle})`}
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="1.5"
      />
      <polygon
        points="32,11 48,20 48,37 32,50 16,37 16,20"
        fill="rgba(10,10,12,0.28)"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="1"
      />
      <polygon
        points="32,19 35.6,26.8 44.2,27.8 37.8,33.6 39.5,42 32,37.8 24.5,42 26.2,33.6 19.8,27.8 28.4,26.8"
        fill="#FFFBEB"
        stroke="rgba(146,64,14,0.35)"
        strokeWidth="0.9"
      />
    </svg>
  );
}

export function KpiProgressRing({
  value,
  max = 100,
  size = 48,
  color = colors.success,
}: {
  value: number;
  max?: number;
  size?: number;
  color?: string;
}) {
  const ratio = Math.max(0.06, Math.min(1, max > 0 ? value / max : 0));
  const stroke = 5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = c * ratio;

  if (Platform.OS !== 'web') {
    return (
      <View style={[styles.nativeRing, { width: size, height: size, borderColor: color }]} />
    );
  }

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ display: 'block', flexShrink: 0 }}>
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="#222227"
        strokeWidth={stroke}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeDasharray={`${dash.toFixed(1)} ${c.toFixed(1)}`}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  );
}

export function KpiRadialTicks({
  percent,
  size = 48,
}: {
  percent: number;
  size?: number;
}) {
  const ticks = 16;
  const activeTicks = Math.round((Math.max(0, Math.min(100, percent)) / 100) * ticks);

  if (Platform.OS !== 'web') {
    return (
      <View style={[styles.nativeRing, { width: size, height: size, borderColor: colors.warning }]} />
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 48 48" style={{ display: 'block', flexShrink: 0 }}>
      {Array.from({ length: ticks }, (_, idx) => {
        const angle = (idx / ticks) * 2 * Math.PI - Math.PI / 2;
        const inner = 15;
        const outer = idx < activeTicks ? 22 : 19;
        const x1 = 24 + Math.cos(angle) * inner;
        const y1 = 24 + Math.sin(angle) * inner;
        const x2 = 24 + Math.cos(angle) * outer;
        const y2 = 24 + Math.sin(angle) * outer;
        const active = idx < activeTicks;
        return (
          <line
            key={idx}
            x1={x1.toFixed(1)}
            y1={y1.toFixed(1)}
            x2={x2.toFixed(1)}
            y2={y2.toFixed(1)}
            stroke={active ? '#F59E0B' : '#27272A'}
            strokeWidth={active ? '2.2' : '1.6'}
            strokeLinecap="round"
          />
        );
      })}
    </svg>
  );
}

export function KpiFlameGauge({
  streak,
  size = 48,
}: {
  streak: number;
  size?: number;
}) {
  const ratio = Math.max(streak > 0 ? 0.14 : 0.04, Math.min(1, streak / 30));
  const stroke = 4.5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = c * ratio;

  if (Platform.OS !== 'web') {
    return (
      <View style={[styles.nativeRing, { width: size, height: size, borderColor: '#F97316', alignItems: 'center', justifyContent: 'center' }]}>
        <Icon name="flame" size={18} color="#F97316" />
      </View>
    );
  }

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ display: 'block', flexShrink: 0 }}>
      <defs>
        <linearGradient id="caFlameGrad" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#EF4444" />
          <stop offset="55%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#FBBF24" />
        </linearGradient>
      </defs>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#222227" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="url(#caFlameGrad)"
        strokeWidth={stroke}
        strokeDasharray={`${dash.toFixed(1)} ${c.toFixed(1)}`}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <path
        d="M24 14c1.5 3.6 6 6.2 6 11a6 6 0 1 1-12 0c0-2.5 1.2-4.6 2.8-6.2-.2 1.8.8 2.8 1.7 3 .4-2.8-.1-5.4 1.5-7.8Z"
        fill="url(#caFlameGrad)"
      />
    </svg>
  );
}

export function DifficultyDonutCard({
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

  const size = 112;
  const stroke = 15;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const easyLen = totalSolved > 0 ? (easy / totalSolved) * c : 0;
  const medLen = totalSolved > 0 ? (medium / totalSolved) * c : 0;
  const hardLen = totalSolved > 0 ? (hard / totalSolved) * c : 0;

  const rows = [
    { label: 'Easy', count: easy, pct: easyPct, color: '#22C55E' },
    { label: 'Medium', count: medium, pct: mediumPct, color: '#F59E0B' },
    { label: 'Hard', count: hard, pct: hardPct, color: '#EF4444' },
  ];

  return (
    <Card style={styles.sectionCard}>
      <View style={styles.sectionHead}>
        <View style={styles.titleRow}>
          <Icon name="target" size={14} color={colors.textSecondary} />
          <Text style={styles.cardTitle}>Difficulty Breakdown</Text>
        </View>
        <Text style={styles.metaText}>{totalSolved} solved</Text>
      </View>

      <View style={styles.donutLayout}>
        {Platform.OS === 'web' ? (
          <View style={styles.donutBox}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ display: 'block' }}>
              <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#1E1E22" strokeWidth={stroke} />
              {totalSolved > 0 ? (
                <>
                  <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={r}
                    fill="none"
                    stroke="#22C55E"
                    strokeWidth={stroke}
                    strokeDasharray={`${easyLen.toFixed(1)} ${c.toFixed(1)}`}
                    strokeDashoffset="0"
                    transform={`rotate(-90 ${size / 2} ${size / 2})`}
                  />
                  <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={r}
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth={stroke}
                    strokeDasharray={`${medLen.toFixed(1)} ${c.toFixed(1)}`}
                    strokeDashoffset={(-easyLen).toFixed(1)}
                    transform={`rotate(-90 ${size / 2} ${size / 2})`}
                  />
                  <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={r}
                    fill="none"
                    stroke="#EF4444"
                    strokeWidth={stroke}
                    strokeDasharray={`${hardLen.toFixed(1)} ${c.toFixed(1)}`}
                    strokeDashoffset={(-(easyLen + medLen)).toFixed(1)}
                    transform={`rotate(-90 ${size / 2} ${size / 2})`}
                  />
                </>
              ) : null}
            </svg>
            <View style={styles.donutCenter}>
              <Text style={styles.donutCount}>{totalSolved}</Text>
              <Text style={styles.donutSub}>Solved</Text>
            </View>
          </View>
        ) : (
          <View style={[styles.nativeDonut, { width: size, height: size }]}>
            <Text style={styles.donutCount}>{totalSolved}</Text>
            <Text style={styles.donutSub}>Solved</Text>
          </View>
        )}

        <View style={styles.diffBarsCol}>
          {rows.map((row) => (
            <View key={row.label} style={styles.diffItem}>
              <View style={styles.diffTopLine}>
                <View style={styles.diffLabelRow}>
                  <Text style={[styles.diffCountNum, { color: row.color }]}>{row.count}</Text>
                  <Text style={styles.diffLabel}>{row.label}</Text>
                </View>
                <Text style={styles.diffPct}>{totalSolved > 0 ? row.pct : 0}%</Text>
              </View>
              <View style={styles.diffTrack}>
                <View
                  style={[
                    styles.diffFill,
                    {
                      backgroundColor: row.color,
                      width: `${totalSolved > 0 ? Math.max(row.pct, row.count > 0 ? 8 : 0) : 0}%`,
                    },
                  ]}
                />
              </View>
            </View>
          ))}
        </View>
      </View>
    </Card>
  );
}

export function EloRatingChartCard({
  rating,
  ratingHistory,
}: {
  rating: number;
  ratingHistory: RatingHistoryEntry[];
}) {
  const width = 560;
  const height = 190;
  const padL = 44;
  const padR = 18;
  const padT = 18;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const hasHistory = ratingHistory.length > 0;
  const points = hasHistory
    ? [
        {
          label: 'Start',
          value: ratingHistory[0]!.ratingBefore,
        },
        ...ratingHistory.map((r) => ({
          label: new Date(r.endedAt).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
          }),
          value: r.ratingAfter,
        })),
      ]
    : [];

  const vals = points.map((p) => p.value);
  const minVal = vals.length > 0 ? Math.floor((Math.min(...vals) - 40) / 50) * 50 : rating - 100;
  const maxVal = vals.length > 0 ? Math.ceil((Math.max(...vals) + 40) / 50) * 50 : rating + 100;
  const span = Math.max(maxVal - minVal, 100);

  const coords = points.map((p, idx) => ({
    ...p,
    x: padL + (idx / Math.max(points.length - 1, 1)) * plotW,
    y: padT + plotH - ((p.value - minVal) / span) * plotH,
  }));

  const linePoints = coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath =
    coords.length >= 2
      ? `M ${coords[0]!.x.toFixed(1)},${(padT + plotH).toFixed(1)} ` +
        coords.map((p) => `L ${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') +
        ` L ${coords[coords.length - 1]!.x.toFixed(1)},${(padT + plotH).toFixed(1)} Z`
      : '';

  const gridTicks = [0, 0.33, 0.66, 1].map((t) => ({
    y: padT + plotH * (1 - t),
    label: Math.round(minVal + span * t),
  }));

  return (
    <Card style={styles.sectionCard}>
      <View style={styles.sectionHead}>
        <View style={styles.titleRow}>
          <MiniGlyph type="chart" size={14} color={colors.textSecondary} />
          <Text style={styles.cardTitle}>Contest ELO Rating History</Text>
        </View>
        <Badge
          label={hasHistory ? `${ratingHistory.length} rated` : 'Unrated'}
          tone={hasHistory ? 'info' : 'neutral'}
          size="sm"
        />
      </View>

      {Platform.OS === 'web' ? (
        <View style={styles.chartWrap}>
          <svg
            width="100%"
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="none"
            style={{ display: 'block', overflow: 'visible' }}
          >
            <defs>
              <linearGradient id="caEloLineGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#F59E0B" />
                <stop offset="52%" stopColor="#10B981" />
                <stop offset="100%" stopColor="#38BDF8" />
              </linearGradient>
              <linearGradient id="caEloAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(16, 185, 129, 0.24)" />
                <stop offset="100%" stopColor="rgba(16, 185, 129, 0)" />
              </linearGradient>
            </defs>

            {gridTicks.map((g, i) => (
              <g key={i}>
                <line
                  x1={padL}
                  y1={g.y.toFixed(1)}
                  x2={width - padR}
                  y2={g.y.toFixed(1)}
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth="1"
                />
                <text
                  x={padL - 8}
                  y={(g.y + 3.5).toFixed(1)}
                  textAnchor="end"
                  fill="#71717A"
                  fontSize="10"
                >
                  {g.label}
                </text>
              </g>
            ))}

            {hasHistory && coords.length >= 2 ? (
              <>
                <path d={areaPath} fill="url(#caEloAreaGrad)" />
                <polyline
                  points={linePoints}
                  fill="none"
                  stroke="url(#caEloLineGrad)"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {coords.map((p, i) => (
                  <g key={i}>
                    <circle
                      cx={p.x.toFixed(1)}
                      cy={p.y.toFixed(1)}
                      r="6"
                      fill={
                        i === coords.length - 1
                          ? 'rgba(56, 189, 248, 0.24)'
                          : 'rgba(16, 185, 129, 0.22)'
                      }
                    />
                    <circle
                      cx={p.x.toFixed(1)}
                      cy={p.y.toFixed(1)}
                      r="3.2"
                      fill={
                        i === 0
                          ? '#F59E0B'
                          : i === coords.length - 1
                            ? '#38BDF8'
                            : '#10B981'
                      }
                    />
                    {coords.length <= 8 || i === 0 || i === coords.length - 1 || i % 2 === 0 ? (
                      <text
                        x={p.x.toFixed(1)}
                        y={height - 8}
                        textAnchor="middle"
                        fill="#71717A"
                        fontSize="10"
                      >
                        {p.label}
                      </text>
                    ) : null}
                  </g>
                ))}
              </>
            ) : (
              <>
                <line
                  x1={padL}
                  y1={(padT + plotH / 2).toFixed(1)}
                  x2={width - padR}
                  y2={(padT + plotH / 2).toFixed(1)}
                  stroke="rgba(245, 158, 11, 0.45)"
                  strokeWidth="1.5"
                  strokeDasharray="6 6"
                />
                <circle
                  cx={(padL + plotW / 2).toFixed(1)}
                  cy={(padT + plotH / 2).toFixed(1)}
                  r="4"
                  fill="#F59E0B"
                />
                <text
                  x={(padL + plotW / 2).toFixed(1)}
                  y={(padT + plotH / 2 - 14).toFixed(1)}
                  textAnchor="middle"
                  fill="#A1A1AA"
                  fontSize="11.5"
                >
                  Baseline {rating} ELO — no rated contests yet
                </text>
              </>
            )}
          </svg>
        </View>
      ) : (
        <View style={styles.nativeHistoryList}>
          {hasHistory ? (
            ratingHistory.slice(-5).map((entry) => (
              <View key={entry.contestId} style={styles.historyRow}>
                <Text style={styles.historyTitle} numberOfLines={1}>
                  {entry.contestTitle}
                </Text>
                <Text
                  style={{
                    color: entry.ratingDelta >= 0 ? colors.success : colors.danger,
                    fontWeight: '700',
                    fontSize: 12.5,
                  }}
                >
                  {entry.ratingBefore} → {entry.ratingAfter} (
                  {entry.ratingDelta >= 0 ? `+${entry.ratingDelta}` : entry.ratingDelta})
                </Text>
              </View>
            ))
          ) : (
            <Text style={styles.metaText}>Baseline {rating} ELO — no rated contests completed yet.</Text>
          )}
        </View>
      )}
    </Card>
  );
}

function heatCellColor(count: number): string {
  if (count <= 0) return '#1B1B1F';
  if (count === 1) return '#064E3B';
  if (count <= 3) return '#047857';
  return '#10B981';
}

export function PortfolioHeatmapCard({ activity }: { activity: DailyActivityItem[] }) {
  const byDate = new Map<string, number>();
  for (const item of activity) {
    byDate.set(item.date.slice(0, 10), item.submissionsCount);
  }

  const weeks = 12;
  const totalDays = weeks * 7;
  const today = new Date();
  const columns: Array<{ monthLabel: string; days: Array<{ key: string; count: number }> }> = [];
  let activeDays = 0;
  let lastMonth = '';

  for (let w = 0; w < weeks; w++) {
    const days: Array<{ key: string; count: number }> = [];
    let firstDateInCol = new Date(today);
    for (let d = 0; d < 7; d++) {
      const offset = totalDays - 1 - (w * 7 + d);
      const dt = new Date(today);
      dt.setDate(today.getDate() - offset);
      if (d === 0) firstDateInCol = dt;
      const key = dt.toISOString().slice(0, 10);
      const count = byDate.get(key) ?? 0;
      if (count > 0) activeDays += 1;
      days.push({ key, count });
    }
    const monthStr = firstDateInCol.toLocaleDateString('en-US', { month: 'short' });
    const monthLabel = monthStr !== lastMonth ? monthStr : '';
    lastMonth = monthStr;
    columns.push({ monthLabel, days });
  }

  const dayLabels = ['Mon', '', 'Wed', '', 'Fri', '', ''];

  return (
    <Card style={styles.sectionCard}>
      <View style={styles.sectionHead}>
        <View style={styles.titleRow}>
          <Icon name="flame" size={14} color={colors.success} />
          <Text style={styles.cardTitle}>12-Week Activity Heatmap</Text>
        </View>
        <Text style={styles.metaText}>{activeDays} active days</Text>
      </View>

      <View style={styles.heatWrap}>
        {/* Real Month Header Row */}
        <View style={styles.heatMonthRow}>
          <View style={styles.dayLabelSpacer} />
          <View style={styles.heatColumnsOuter}>
            {columns.map((col, idx) => (
              <Text key={idx} style={styles.monthLabel}>
                {col.monthLabel}
              </Text>
            ))}
          </View>
        </View>

        <View style={styles.heatBodyRow}>
          <View style={styles.dayLabelsCol}>
            {dayLabels.map((lbl, idx) => (
              <Text key={idx} style={styles.dayLabel}>
                {lbl}
              </Text>
            ))}
          </View>
          <View style={styles.heatColumnsOuter}>
            {columns.map((col, wIdx) => (
              <View key={wIdx} style={styles.heatCol}>
                {col.days.map((cell) => (
                  <View
                    key={cell.key}
                    style={[
                      styles.heatCell,
                      { backgroundColor: heatCellColor(cell.count) },
                    ]}
                  />
                ))}
              </View>
            ))}
          </View>
        </View>
      </View>

      <View style={styles.legendRow}>
        <Text style={styles.legendLabel}>Less</Text>
        {['#1B1B1F', '#064E3B', '#047857', '#10B981'].map((bg) => (
          <View key={bg} style={[styles.legendBox, { backgroundColor: bg }]} />
        ))}
        <Text style={styles.legendLabel}>More</Text>
      </View>
    </Card>
  );
}

function badgePalette(code: string): {
  icon: 'trophy' | 'award' | 'flame' | 'bolt' | 'target';
  color: string;
  bg: string;
  border: string;
} {
  const c = code.toLowerCase();
  if (c.includes('streak') || c.includes('fire')) {
    return {
      icon: 'flame',
      color: '#FB923C',
      bg: 'rgba(249, 115, 22, 0.12)',
      border: 'rgba(249, 115, 22, 0.35)',
    };
  }
  if (c.includes('first') || c.includes('blood')) {
    return {
      icon: 'trophy',
      color: '#E4E4E7',
      bg: 'rgba(244, 244, 246, 0.08)',
      border: 'rgba(244, 244, 246, 0.24)',
    };
  }
  if (c.includes('contest') || c.includes('arena') || c.includes('rank')) {
    return {
      icon: 'award',
      color: '#FBBF24',
      bg: 'rgba(245, 158, 11, 0.12)',
      border: 'rgba(245, 158, 11, 0.36)',
    };
  }
  if (c.includes('solver') || c.includes('problem')) {
    return {
      icon: 'target',
      color: '#34D399',
      bg: 'rgba(16, 185, 129, 0.12)',
      border: 'rgba(16, 185, 129, 0.35)',
    };
  }
  return {
    icon: 'bolt',
    color: '#7DD3FC',
    bg: 'rgba(56, 189, 248, 0.12)',
    border: 'rgba(56, 189, 248, 0.32)',
  };
}

export function MetallicAchievementsCard({
  achievements,
}: {
  achievements: AchievementItem[];
}) {
  const unlocked = achievements.filter((a) => Boolean(a.unlockedAt));

  return (
    <Card style={styles.sectionCard}>
      <View style={styles.sectionHead}>
        <View style={styles.titleRow}>
          <Icon name="trophy" size={14} color={colors.warning} />
          <Text style={styles.cardTitle}>Unlocked Achievements</Text>
        </View>
        <Badge label={`${unlocked.length}`} tone={unlocked.length > 0 ? 'warning' : 'neutral'} size="sm" />
      </View>

      {unlocked.length === 0 ? (
        <View style={styles.achEmpty}>
          <Icon name="award" size={22} color={colors.textMuted} />
          <Text style={styles.metaText}>No badges unlocked yet.</Text>
        </View>
      ) : (
        <View style={styles.achGrid}>
          {unlocked.map((ach) => {
            const p = badgePalette(ach.code);
            return (
              <View key={ach.id} style={styles.achTile}>
                <View style={[styles.achMedal, { backgroundColor: p.bg, borderColor: p.border }]}>
                  <Icon name={p.icon} size={20} color={p.color} />
                </View>
                <Text style={styles.achTitle} numberOfLines={2}>
                  {ach.title}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  sectionCard: {
    padding: 16,
    gap: 12,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 14.5,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  metaText: {
    color: colors.textMuted,
    fontSize: 12,
  },
  nativeEmblem: {
    borderRadius: 14,
    borderWidth: 1.5,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nativeRing: {
    borderRadius: 999,
    borderWidth: 4,
    backgroundColor: '#18181B',
  },
  donutLayout: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    flexWrap: 'wrap',
  },
  donutBox: {
    width: 112,
    height: 112,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nativeDonut: {
    borderRadius: 999,
    borderWidth: 12,
    borderColor: '#22C55E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutCount: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  donutSub: {
    color: colors.textMuted,
    fontSize: 10.5,
    fontWeight: '600',
  },
  diffBarsCol: {
    flex: 1,
    minWidth: 140,
    gap: 12,
  },
  diffItem: {
    gap: 5,
  },
  diffTopLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  diffLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  diffCountNum: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  diffLabel: {
    color: colors.textSecondary,
    fontSize: 12.5,
    fontWeight: '500',
  },
  diffPct: {
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  diffTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#1E1E22',
    overflow: 'hidden',
  },
  diffFill: {
    height: 6,
    borderRadius: 3,
  },
  chartWrap: {
    width: '100%',
    minHeight: 190,
  },
  nativeHistoryList: {
    gap: 6,
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  historyTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
    paddingRight: 8,
  },
  heatWrap: {
    gap: 6,
  },
  heatMonthRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dayLabelSpacer: {
    width: 30,
  },
  heatBodyRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  dayLabelsCol: {
    width: 30,
    justifyContent: 'space-between',
    paddingVertical: 1,
  },
  dayLabel: {
    color: colors.textMuted,
    fontSize: 9.5,
    height: 12,
    lineHeight: 12,
  },
  heatColumnsOuter: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 3,
  },
  monthLabel: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 9.5,
    minWidth: 12,
  },
  heatCol: {
    flex: 1,
    gap: 3,
    alignItems: 'center',
  },
  heatCell: {
    width: '100%',
    aspectRatio: 1,
    maxWidth: 16,
    minWidth: 8,
    borderRadius: 3,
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
  legendBox: {
    width: 10,
    height: 10,
    borderRadius: 2.5,
  },
  achEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  achGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  achTile: {
    width: '30%',
    minWidth: 84,
    flexGrow: 1,
    backgroundColor: '#18181B',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 8,
  },
  achMedal: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  achTitle: {
    color: colors.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 15,
  },
});

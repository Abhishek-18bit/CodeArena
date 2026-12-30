import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

const HEAT_DATA = [
  0, 1, 2, 0, 1, 3, 2, 1, 0, 2, 3, 4, 1, 2, 3, 2,
  1, 2, 3, 1, 0, 2, 4, 2, 1, 3, 2, 3, 2, 1, 4, 3,
  0, 0, 1, 2, 3, 1, 2, 3, 2, 1, 4, 4, 3, 2, 3, 4,
  2, 1, 0, 3, 2, 4, 1, 2, 3, 2, 1, 3, 0, 2, 3, 4,
  1, 2, 1, 2, 4, 3, 2, 1, 2, 4, 3, 4, 2, 3, 4, 4,
];

const CONTEST_POINTS = [
  { x: 14, y: 84, label: '#104', elo: 1420, delta: '+14' },
  { x: 64, y: 74, label: '#108', elo: 1508, delta: '+88' },
  { x: 114, y: 66, label: '#112', elo: 1546, delta: '+38' },
  { x: 164, y: 46, label: '#116', elo: 1668, delta: '+122' },
  { x: 214, y: 34, label: '#120', elo: 1794, delta: '+126' },
  { x: 266, y: 16, label: '#124', elo: 1842, delta: '+48' },
];

const RADAR_TOPICS = [
  { label: 'ARRAYS', pct: 92, color: '#F1F0EC' },
  { label: 'TREES', pct: 76, color: '#D6D3CE' },
  { label: 'GRAPHS', pct: 71, color: '#E04F33' },
  { label: 'GREEDY', pct: 68, color: '#9A9893' },
  { label: 'SQL', pct: 61, color: '#9A9893' },
  { label: 'DP', pct: 48, color: '#E04F33' },
];

function heatColor(v: number): string {
  if (v <= 0) return '#1B1B20';
  if (v === 1) return '#27272C';
  if (v === 2) return '#4A4945';
  if (v === 3) return '#10B981';
  return '#F1F0EC';
}

function formatTimer(totalSecs: number): string {
  const h = String(Math.floor(totalSecs / 3600)).padStart(2, '0');
  const m = String(Math.floor((totalSecs % 3600) / 60)).padStart(2, '0');
  const s = String(totalSecs % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

function asHtmlEl(node: unknown): HTMLElement | null {
  return typeof HTMLElement !== 'undefined' && node instanceof HTMLElement ? node : null;
}

function injectTelKeyframes() {
  if (typeof document === 'undefined' || document.getElementById('ca-tel-keyframes')) return;
  const tag = document.createElement('style');
  tag.id = 'ca-tel-keyframes';
  tag.textContent = `
    @keyframes caTelPulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.42; transform: scale(1.26); } }
    .ca-tel-pulse { transform-origin: center; transform-box: fill-box; animation: caTelPulse 1.3s ease-in-out infinite; }
    .ca-tel-arc { transition: stroke-dashoffset 950ms cubic-bezier(0.22, 1, 0.36, 1); }
    .ca-tel-line { stroke-dasharray: 320; stroke-dashoffset: 320; transition: stroke-dashoffset 1200ms cubic-bezier(0.22, 1, 0.36, 1); }
    .ca-tel-line.drawn { stroke-dashoffset: 0; }
    .ca-tel-radar { transition: all 820ms cubic-bezier(0.22, 1, 0.36, 1); }
    @media (prefers-reduced-motion: reduce) { .ca-tel-pulse { animation: none; } }
  `;
  document.head.appendChild(tag);
}

interface TelemetrySectionProps {
  isTablet: boolean;
  onLayoutY: (y: number) => void;
  card1Ref: React.RefObject<View>;
  card2Ref: React.RefObject<View>;
}

export function TelemetrySection({
  isTablet,
  onLayoutY,
  card1Ref,
  card2Ref,
}: TelemetrySectionProps) {
  const sectionRef = useRef<View | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const hasPlayedRef = useRef(false);

  const [played, setPlayed] = useState(true);
  const [replayKey, setReplayKey] = useState(0);
  const [ringCount, setRingCount] = useState(131);
  const [eloRoll, setEloRoll] = useState(1842);
  const [scrubIdx, setScrubIdx] = useState<number | null>(null);
  const [heatColLimit, setHeatColLimit] = useState(16);
  const [secsLeft, setSecsLeft] = useState(6 * 3600 + 14 * 60 + 22);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    injectTelKeyframes();
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setPlayed(true);
      setRingCount(131);
      setEloRoll(1842);
      setHeatColLimit(16);
      return;
    }

    const timer = window.setInterval(() => {
      setSecsLeft((s) => (s > 0 ? s - 1 : 24 * 3600));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const runSequence = () => {
      setPlayed(false);
      setRingCount(0);
      setEloRoll(1420);
      setHeatColLimit(0);

      const startTimer = window.setTimeout(() => setPlayed(true), 60);
      let frame = 0;
      const roll = window.setInterval(() => {
        frame += 1;
        const p = Math.min(1, frame / 22);
        setRingCount(Math.round(131 * p));
        setEloRoll(1420 + Math.round(422 * p));
        setHeatColLimit(Math.ceil(16 * p));
        if (p >= 1) window.clearInterval(roll);
      }, 48);

      return () => {
        window.clearTimeout(startTimer);
        window.clearInterval(roll);
      };
    };

    if (replayKey > 0) return runSequence();

    const el = asHtmlEl(sectionRef.current);
    if (!el || typeof IntersectionObserver === 'undefined') return runSequence();

    let cancelSeq: (() => void) | undefined;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !hasPlayedRef.current) {
          hasPlayedRef.current = true;
          cancelSeq = runSequence();
          obs.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    obs.observe(el);
    return () => {
      obs.disconnect();
      cancelSeq?.();
    };
  }, [replayKey]);

  const activePoint = scrubIdx !== null ? CONTEST_POINTS[scrubIdx] : CONTEST_POINTS[5];
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const ringOffset = played ? circumference * (1 - 131 / 180) : circumference;

  const heatRows: number[][] = [];
  for (let r = 0; r < 5; r += 1) {
    heatRows.push(HEAT_DATA.slice(r * 16, r * 16 + 16));
  }

  return (
    <View
      ref={sectionRef}
      onLayout={(e) => onLayoutY(e.nativeEvent.layout.y)}
      style={styles.sectionWrap}
    >
      <View style={styles.sectionHeader}>
        <View style={styles.headRow}>
          <Text style={styles.sectionEyebrow}>03 — PRACTICE & TELEMETRY</Text>
          <Pressable onPress={() => setReplayKey((k) => k + 1)} style={styles.replayBtn}>
            <Text style={styles.replayText}>↻ Replay</Text>
          </Pressable>
        </View>
        <Text style={styles.sectionTitle}>Every submission sharpens your signal</Text>
        <Text style={styles.sectionSub}>
          Track daily streaks, contest ELO progression, and topic mastery in one calibrated
          telemetry console.
        </Text>
      </View>

      <View style={[styles.grid, !isTablet && styles.stack]}>
        {/* LEFT CARD: Daily Challenge + Countdown + Progress Ring + Topic Radar */}
        <View ref={card1Ref} style={[styles.card, isTablet && styles.half]}>
          <View style={styles.topRow}>
            <Text style={styles.label}>DAILY // RESET IN</Text>
            <View style={styles.topRight}>
              <Text style={styles.countdown}>{formatTimer(secsLeft)}</Text>
              <View style={styles.xpTag}>
                <Text style={styles.xpTagText}>+50 XP</Text>
              </View>
            </View>
          </View>

          <View style={styles.dailyHero}>
            {Platform.OS === 'web' ? (
              <svg width="64" height="64" viewBox="0 0 64 64" style={{ flexShrink: 0 }}>
                <circle cx="32" cy="32" r={radius} fill="none" stroke="#222226" strokeWidth="4.5" />
                <circle
                  cx="32"
                  cy="32"
                  r={radius}
                  fill="none"
                  stroke="#F1F0EC"
                  strokeWidth="4.5"
                  strokeDasharray={circumference}
                  strokeDashoffset={ringOffset}
                  transform="rotate(-90 32 32)"
                  className="ca-tel-arc"
                />
                <text
                  x="32"
                  y="36"
                  textAnchor="middle"
                  fill="#F1F0EC"
                  fontSize="12"
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  {ringCount}
                </text>
              </svg>
            ) : (
              <View style={styles.ringNative}>
                <Text style={styles.ringNativeTxt}>{ringCount}</Text>
              </View>
            )}
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.cardTitle}>Search in Rotated Sorted Array</Text>
              <Text style={styles.metaText}>O(log n) binary search · 131 / 180 solved</Text>
            </View>
          </View>

          <View style={styles.shieldRow}>
            <Text style={styles.shieldLabel}>FREEZE SHIELD</Text>
            <View style={styles.shieldPips}>
              <View style={[styles.pip, styles.pipActive]} />
              <View style={[styles.pip, styles.pipActive]} />
              <View style={styles.pip} />
              <Text style={styles.shieldVal}>2 / 3</Text>
            </View>
          </View>

          <View style={styles.diffList}>
            {[
              { label: 'EASY', pct: '78%', count: 48, color: '#10B981' },
              { label: 'MED', pct: '64%', count: 64, color: '#F1F0EC' },
              { label: 'HARD', pct: '38%', count: 19, color: '#E04F33' },
            ].map((d) => (
              <View key={d.label} style={styles.diffRow}>
                <Text style={styles.diffLbl}>{d.label}</Text>
                <View style={styles.track}>
                  <View
                    style={[
                      styles.fill,
                      { width: (played ? d.pct : '0%') as never, backgroundColor: d.color },
                    ]}
                  />
                </View>
                <Text style={styles.diffNum}>{d.count}</Text>
              </View>
            ))}
          </View>

          {/* Concept C: Animated 6-Axis Topic Signal Radar */}
          <View style={styles.radarBox}>
            <View style={styles.radarHead}>
              <Text style={styles.radarHeadLbl}>TOPIC SIGNAL RADAR</Text>
              <Text style={styles.radarLive}>6 TRACKS</Text>
            </View>
            <View style={[styles.radarGrid, !isTablet && styles.stack]}>
              {Platform.OS === 'web' ? (
                <svg viewBox="0 0 210 144" style={{ width: '100%', maxWidth: 205, display: 'block' }}>
                  <polygon points="105,18 156,46 156,98 105,126 54,98 54,46" fill="none" stroke="rgba(255,255,255,0.09)" />
                  <polygon points="105,42 135,58 135,86 105,102 75,86 75,58" fill="none" stroke="rgba(255,255,255,0.06)" />
                  <polygon
                    points={
                      played
                        ? '105,22 141,54 129,88 105,104 67,93 70,55'
                        : '105,72 105,72 105,72 105,72 105,72 105,72'
                    }
                    fill="rgba(224,79,51,0.18)"
                    stroke="#E04F33"
                    strokeWidth="1.6"
                    className="ca-tel-radar"
                  />
                  <text x="105" y="12" textAnchor="middle" fill="#9A9893" fontSize="11" fontFamily="monospace">ARRAYS</text>
                  <text x="180" y="48" textAnchor="middle" fill="#9A9893" fontSize="11" fontFamily="monospace">GRAPHS</text>
                  <text x="172" y="104" textAnchor="middle" fill="#9A9893" fontSize="11" fontFamily="monospace">DP</text>
                  <text x="105" y="139" textAnchor="middle" fill="#9A9893" fontSize="11" fontFamily="monospace">SQL</text>
                  <text x="34" y="104" textAnchor="middle" fill="#9A9893" fontSize="11" fontFamily="monospace">TREES</text>
                  <text x="32" y="48" textAnchor="middle" fill="#9A9893" fontSize="11" fontFamily="monospace">GREEDY</text>
                </svg>
              ) : null}

              <View style={styles.radarBars}>
                {RADAR_TOPICS.map((t) => (
                  <View key={t.label} style={styles.miniRow}>
                    <Text style={styles.miniLbl}>{t.label}</Text>
                    <View style={styles.miniTrack}>
                      <View
                        style={[
                          styles.fill,
                          { width: (played ? `${t.pct}%` : '0%') as never, backgroundColor: t.color },
                        ]}
                      />
                    </View>
                    <Text style={styles.miniNum}>{t.pct}%</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        </View>

        {/* RIGHT CARD: Interactive ELO Scrubber + Square 12-Week Heatmap */}
        <View ref={card2Ref} style={[styles.card, isTablet && styles.half]}>
          <View style={styles.topRow}>
            <Text style={styles.label}>ELO RATING CURVE</Text>
            <Text style={styles.eloVal}>
              {scrubIdx !== null
                ? `${activePoint.label} · ${activePoint.elo.toLocaleString()} ELO (${activePoint.delta})`
                : `${eloRoll.toLocaleString()} ELO · TOP 6%`}
            </Text>
          </View>

          <View style={styles.chartWrap}>
            {Platform.OS === 'web' ? (
              <svg
                ref={svgRef}
                viewBox="0 0 280 100"
                style={{ width: '100%', display: 'block', cursor: 'crosshair' }}
                onPointerMove={(e) => {
                  const svg = svgRef.current;
                  if (!svg) return;
                  const rect = svg.getBoundingClientRect();
                  const vx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 280;
                  let bestIdx = 0;
                  let bestDist = Infinity;
                  CONTEST_POINTS.forEach((p, idx) => {
                    const d = Math.abs(p.x - vx);
                    if (d < bestDist) {
                      bestDist = d;
                      bestIdx = idx;
                    }
                  });
                  setScrubIdx(bestIdx);
                }}
                onPointerLeave={() => setScrubIdx(null)}
              >
                <defs>
                  <linearGradient id="ca-mob-elo-carbon" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="rgba(241,240,236,0.18)" />
                    <stop offset="100%" stopColor="rgba(241,240,236,0)" />
                  </linearGradient>
                </defs>
                <line x1="8" y1="26" x2="272" y2="26" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
                <line x1="8" y1="58" x2="272" y2="58" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
                <path
                  d="M 14 84 L 64 74 L 114 66 L 164 46 L 214 34 L 266 16 L 266 94 L 14 94 Z"
                  fill="url(#ca-mob-elo-carbon)"
                />
                <polyline
                  points="14,84 64,74 114,66 164,46 214,34 266,16"
                  fill="none"
                  stroke="#F1F0EC"
                  strokeWidth="2"
                  className={played ? 'ca-tel-line drawn' : 'ca-tel-line'}
                />
                <line
                  x1={activePoint.x}
                  y1="8"
                  x2={activePoint.x}
                  y2="92"
                  stroke="#E04F33"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                  opacity={scrubIdx !== null ? 0.9 : 0}
                />
                <circle
                  cx={activePoint.x}
                  cy={activePoint.y}
                  r="4.5"
                  fill="#E04F33"
                  stroke="#0F0F11"
                  strokeWidth="1.5"
                  className={scrubIdx === null ? 'ca-tel-pulse' : undefined}
                />
              </svg>
            ) : (
              <Text style={styles.metaText}>1,420 → 1,842 ELO (+422)</Text>
            )}

            <View style={styles.axisRow}>
              {CONTEST_POINTS.map((p, idx) => (
                <Text
                  key={p.label}
                  style={[styles.axisTxt, scrubIdx === idx && styles.axisTxtActive]}
                >
                  {p.label}
                </Text>
              ))}
            </View>
          </View>

          <View style={styles.heatSection}>
            <View style={styles.topRow}>
              <Text style={styles.label}>12-WEEK ACTIVITY</Text>
              <Text style={styles.streakVal}>14-day streak</Text>
            </View>
            <View style={styles.heatGrid}>
              {heatRows.map((row, rIdx) => (
                <View key={rIdx} style={styles.heatRow}>
                  {row.map((val, cIdx) => (
                    <View
                      key={`${rIdx}-${cIdx}`}
                      style={[
                        styles.heatCell,
                        { backgroundColor: cIdx < heatColLimit ? heatColor(val) : '#1B1B20' },
                      ]}
                    />
                  ))}
                </View>
              ))}
            </View>
            <View style={styles.legendRow}>
              <Text style={styles.legendHint}>HOVER ELO TO SCRUB</Text>
              <View style={styles.legendScale}>
                <Text style={styles.legendHint}>Less</Text>
                {[0, 1, 2, 3, 4].map((lv) => (
                  <View key={lv} style={[styles.legendDot, { backgroundColor: heatColor(lv) }]} />
                ))}
                <Text style={styles.legendHint}>More</Text>
              </View>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionWrap: {
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
    paddingHorizontal: 24,
    paddingTop: 72,
    gap: 24,
  },
  sectionHeader: {
    gap: 8,
    maxWidth: 680,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  sectionEyebrow: {
    color: '#8A8883',
    fontFamily: 'monospace',
    fontSize: 11,
    fontWeight: '500',
    letterSpacing: 1.4,
  },
  replayBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  replayText: {
    color: '#A8A6A1',
    fontFamily: 'monospace',
    fontSize: 10.5,
  },
  sectionTitle: {
    color: '#F1F0EC',
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -0.9,
  },
  sectionSub: {
    color: '#9A9893',
    fontSize: 14.5,
    lineHeight: 22,
  },
  grid: {
    flexDirection: 'row',
    gap: 14,
  },
  stack: {
    flexDirection: 'column',
  },
  half: {
    flex: 1,
  },
  card: {
    backgroundColor: 'rgba(19, 19, 22, 0.94)',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    padding: 18,
    gap: 14,
    justifyContent: 'space-between',
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(12px)',
          boxShadow: '0 14px 36px rgba(0, 0, 0, 0.48)',
        } as object)
      : {}),
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  label: {
    color: '#8A8883',
    fontFamily: 'monospace',
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 1,
  },
  countdown: {
    color: '#E04F33',
    fontFamily: 'monospace',
    fontSize: 11.5,
    fontWeight: '700',
  },
  xpTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 3,
    backgroundColor: 'rgba(224, 79, 51, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(224, 79, 51, 0.34)',
  },
  xpTagText: {
    color: '#E04F33',
    fontFamily: 'monospace',
    fontSize: 10,
    fontWeight: '700',
  },
  dailyHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  ringNative: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 4,
    borderColor: '#F1F0EC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringNativeTxt: {
    color: '#F1F0EC',
    fontFamily: 'monospace',
    fontWeight: '700',
  },
  cardTitle: {
    color: '#F1F0EC',
    fontSize: 16,
    fontWeight: '700',
  },
  metaText: {
    color: '#8A8883',
    fontFamily: 'monospace',
    fontSize: 11,
  },
  shieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 4,
    backgroundColor: '#0B0B0D',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
  },
  shieldLabel: {
    color: '#9A9893',
    fontFamily: 'monospace',
    fontSize: 10.5,
  },
  shieldPips: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  pip: {
    width: 8,
    height: 8,
    borderRadius: 1,
    backgroundColor: '#27272C',
  },
  pipActive: {
    backgroundColor: '#F1F0EC',
  },
  shieldVal: {
    color: '#F1F0EC',
    fontFamily: 'monospace',
    fontSize: 11,
    marginLeft: 4,
    fontWeight: '600',
  },
  diffList: {
    gap: 7,
  },
  diffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  diffLbl: {
    width: 40,
    color: '#9A9893',
    fontFamily: 'monospace',
    fontSize: 10.5,
  },
  track: {
    flex: 1,
    height: 6,
    borderRadius: 1,
    backgroundColor: '#1F1F24',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 1,
    ...(Platform.OS === 'web'
      ? ({ transition: 'width 680ms cubic-bezier(0.22, 1, 0.36, 1)' } as object)
      : {}),
  },
  diffNum: {
    width: 24,
    textAlign: 'right',
    color: '#F1F0EC',
    fontFamily: 'monospace',
    fontSize: 11,
    fontWeight: '700',
  },
  radarBox: {
    backgroundColor: '#0B0B0D',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 12,
    gap: 10,
  },
  radarHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  radarHeadLbl: {
    color: '#8A8883',
    fontFamily: 'monospace',
    fontSize: 10,
    letterSpacing: 0.9,
  },
  radarLive: {
    color: '#E04F33',
    fontFamily: 'monospace',
    fontSize: 10,
    fontWeight: '600',
  },
  radarGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  radarBars: {
    flex: 1,
    gap: 6,
    width: '100%',
  },
  miniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  miniLbl: {
    width: 48,
    color: '#9A9893',
    fontFamily: 'monospace',
    fontSize: 10,
  },
  miniTrack: {
    flex: 1,
    height: 4,
    borderRadius: 1,
    backgroundColor: '#1F1F24',
    overflow: 'hidden',
  },
  miniNum: {
    width: 28,
    textAlign: 'right',
    color: '#F1F0EC',
    fontFamily: 'monospace',
    fontSize: 10,
  },
  eloVal: {
    color: '#F1F0EC',
    fontFamily: 'monospace',
    fontSize: 11.5,
    fontWeight: '700',
  },
  chartWrap: {
    backgroundColor: '#0B0B0D',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 12,
    gap: 6,
  },
  axisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  axisTxt: {
    color: '#6E6D68',
    fontFamily: 'monospace',
    fontSize: 10,
  },
  axisTxtActive: {
    color: '#E04F33',
    fontWeight: '700',
  },
  heatSection: {
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  streakVal: {
    color: '#F1F0EC',
    fontFamily: 'monospace',
    fontSize: 11,
    fontWeight: '600',
  },
  heatGrid: {
    gap: 5,
  },
  heatRow: {
    flexDirection: 'row',
    gap: 5,
  },
  heatCell: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 2,
    ...(Platform.OS === 'web'
      ? ({ transition: 'background-color 260ms ease' } as object)
      : {}),
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  legendHint: {
    color: '#6E6D68',
    fontFamily: 'monospace',
    fontSize: 9.5,
    letterSpacing: 0.6,
  },
  legendScale: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 1.5,
  },
});

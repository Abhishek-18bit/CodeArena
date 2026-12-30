'use client';

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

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

export function TelemetrySection() {
  const sectionRef = useRef<HTMLElement | null>(null);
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
    if (typeof window === 'undefined') return;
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
    if (typeof window === 'undefined') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const runSequence = () => {
      setPlayed(false);
      setRingCount(0);
      setEloRoll(1420);
      setHeatColLimit(0);

      const startTimer = window.setTimeout(() => {
        setPlayed(true);
      }, 60);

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

    if (replayKey > 0) {
      return runSequence();
    }

    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      return runSequence();
    }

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

  const handleScrub = (e: ReactPointerEvent<SVGSVGElement>) => {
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
  };

  const activePoint = scrubIdx !== null ? CONTEST_POINTS[scrubIdx] : CONTEST_POINTS[5];
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const ringOffset = played ? circumference * (1 - 131 / 180) : circumference;

  return (
    <section ref={sectionRef} id="practice" className="showcase-section">
      <div className="section-head">
        <div className="tel-head-row">
          <span className="section-eyebrow">03 — PRACTICE & TELEMETRY</span>
          <button
            type="button"
            className="tel-replay-btn"
            onClick={() => setReplayKey((k) => k + 1)}
          >
            ↻ Replay
          </button>
        </div>
        <h2>Every submission sharpens your signal</h2>
        <p>
          Track daily streaks, contest ELO progression, and topic mastery in one calibrated
          telemetry console.
        </p>
      </div>

      <div className="bento-two tel-grid">
        {/* LEFT CARD: Daily Challenge + Countdown + Progress Ring + Topic Radar */}
        <div data-tilt-card className="card card-specular tilt-card gsap-practice-card tel-card">
          <div className="tel-top-row">
            <span className="kpi-label">DAILY // RESET IN</span>
            <div className="tel-top-right">
              <span className="tel-countdown">{formatTimer(secsLeft)}</span>
              <span className="tel-xp-tag">+50 XP</span>
            </div>
          </div>

          <div className="tel-daily-hero">
            <svg width="64" height="64" viewBox="0 0 64 64" className="tel-ring-svg">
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
                className="tel-ring-arc"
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
            <div className="tel-daily-copy">
              <h3>Search in Rotated Sorted Array</h3>
              <p className="tel-sub-meta">O(log n) binary search · 131 / 180 solved</p>
            </div>
          </div>

          <div className="tel-shield-row">
            <span className="tel-shield-label">FREEZE SHIELD</span>
            <div className="tel-shield-pips">
              <span className="tel-pip active" />
              <span className="tel-pip active" />
              <span className="tel-pip" />
              <span className="tel-shield-val">2 / 3</span>
            </div>
          </div>

          <div className="tel-diff-list">
            {[
              { label: 'EASY', pct: '78%', count: 48, color: '#10B981' },
              { label: 'MED', pct: '64%', count: 64, color: '#F1F0EC' },
              { label: 'HARD', pct: '38%', count: 19, color: '#E04F33' },
            ].map((d) => (
              <div key={d.label} className="tel-diff-row">
                <span>{d.label}</span>
                <div className="tel-track">
                  <div
                    className="tel-fill"
                    style={{ width: played ? d.pct : '0%', background: d.color }}
                  />
                </div>
                <strong>{d.count}</strong>
              </div>
            ))}
          </div>

          {/* Concept C: Animated 6-Axis Topic Signal Radar */}
          <div className="tel-radar-box">
            <div className="tel-radar-head">
              <span>TOPIC SIGNAL RADAR</span>
              <span className="tel-live-tag">6 TRACKS</span>
            </div>
            <div className="tel-radar-grid">
              <svg viewBox="0 0 210 144" className="tel-radar-svg">
                <polygon
                  points="105,18 156,46 156,98 105,126 54,98 54,46"
                  fill="none"
                  stroke="rgba(255,255,255,0.09)"
                />
                <polygon
                  points="105,42 135,58 135,86 105,102 75,86 75,58"
                  fill="none"
                  stroke="rgba(255,255,255,0.06)"
                />
                <polygon
                  points={
                    played
                      ? '105,22 141,54 129,88 105,104 67,93 70,55'
                      : '105,72 105,72 105,72 105,72 105,72 105,72'
                  }
                  fill="rgba(224,79,51,0.18)"
                  stroke="#E04F33"
                  strokeWidth="1.6"
                  className="tel-radar-poly"
                />
                <text x="105" y="12" textAnchor="middle" className="tel-radar-lbl">ARRAYS</text>
                <text x="180" y="48" textAnchor="middle" className="tel-radar-lbl">GRAPHS</text>
                <text x="172" y="104" textAnchor="middle" className="tel-radar-lbl">DP</text>
                <text x="105" y="139" textAnchor="middle" className="tel-radar-lbl">SQL</text>
                <text x="34" y="104" textAnchor="middle" className="tel-radar-lbl">TREES</text>
                <text x="32" y="48" textAnchor="middle" className="tel-radar-lbl">GREEDY</text>
              </svg>

              <div className="tel-radar-bars">
                {RADAR_TOPICS.map((t) => (
                  <div key={t.label} className="tel-mini-row">
                    <span>{t.label}</span>
                    <div className="tel-mini-track">
                      <div
                        className="tel-fill"
                        style={{ width: played ? `${t.pct}%` : '0%', background: t.color }}
                      />
                    </div>
                    <strong>{t.pct}%</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT CARD: Interactive ELO Scrubber + Square 12-Week Heatmap */}
        <div data-tilt-card className="card card-specular tilt-card gsap-practice-card tel-card">
          <div className="tel-top-row">
            <span className="kpi-label">ELO RATING CURVE</span>
            <span className="tel-elo-val">
              {scrubIdx !== null
                ? `${activePoint.label} · ${activePoint.elo.toLocaleString()} ELO (${activePoint.delta})`
                : `${eloRoll.toLocaleString()} ELO · TOP 6%`}
            </span>
          </div>

          <div className="tel-chart-wrap">
            <svg
              ref={svgRef}
              viewBox="0 0 280 100"
              className="tel-chart-svg"
              onPointerMove={handleScrub}
              onPointerLeave={() => setScrubIdx(null)}
            >
              <defs>
                <linearGradient id="ca-elo-carbon" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgba(241,240,236,0.18)" />
                  <stop offset="100%" stopColor="rgba(241,240,236,0)" />
                </linearGradient>
              </defs>
              <line x1="8" y1="26" x2="272" y2="26" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
              <line x1="8" y1="58" x2="272" y2="58" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
              <path
                d="M 14 84 L 64 74 L 114 66 L 164 46 L 214 34 L 266 16 L 266 94 L 14 94 Z"
                fill="url(#ca-elo-carbon)"
              />
              <polyline
                points="14,84 64,74 114,66 164,46 214,34 266,16"
                fill="none"
                stroke="#F1F0EC"
                strokeWidth="2"
                className={`tel-elo-line ${played ? 'drawn' : ''}`}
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
                className={scrubIdx === null ? 'tel-pulse-dot' : undefined}
              />
            </svg>
            <div className="tel-axis-row">
              {CONTEST_POINTS.map((p, idx) => (
                <span key={p.label} className={scrubIdx === idx ? 'active' : ''}>
                  {p.label}
                </span>
              ))}
            </div>
          </div>

          <div className="tel-heat-section">
            <div className="tel-top-row">
              <span className="kpi-label">12-WEEK ACTIVITY</span>
              <span className="tel-streak-val">14-day streak</span>
            </div>
            <div className="tel-heat-grid">
              {HEAT_DATA.map((v, i) => {
                const col = i % 16;
                return (
                  <span
                    key={i}
                    className="tel-heat-cell"
                    style={{
                      background: col < heatColLimit ? heatColor(v) : '#1B1B20',
                    }}
                  />
                );
              })}
            </div>
            <div className="tel-legend-row">
              <span>HOVER ELO TO SCRUB</span>
              <div className="tel-legend">
                <span>Less</span>
                {[0, 1, 2, 3, 4].map((lv) => (
                  <i key={lv} style={{ background: heatColor(lv) }} />
                ))}
                <span>More</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

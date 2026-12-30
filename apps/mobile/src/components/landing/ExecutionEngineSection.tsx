import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../ui/Icons';
import { SectorNodeMark } from '../ui/SectorNodeMark';

type MockLang = 'typescript' | 'cpp' | 'python' | 'java' | 'rust';
type MockTab = 'problem' | 'editorial' | 'submissions';

interface CodeToken {
  text: string;
  color: string;
}

const CODE_COLORS = {
  kw: '#F1F0EC',
  id: '#D6D3CE',
  mut: '#9A9893',
  lit: '#E04F33',
  num: '#6E6D68',
};

const MOCK_CODE: Record<
  MockLang,
  { label: string; runtime: string; memory: string; lines: CodeToken[][] }
> = {
  typescript: {
    label: 'TypeScript',
    runtime: '14 ms',
    memory: '36.4 MB',
    lines: [
      [{ text: 'function ', color: CODE_COLORS.kw }, { text: 'shortestCycle', color: CODE_COLORS.id }, { text: '(n: number, edges: number[][]) {', color: CODE_COLORS.mut }],
      [{ text: '  const ', color: CODE_COLORS.kw }, { text: 'q = [s]; dist[s] = ', color: CODE_COLORS.mut }, { text: '0', color: CODE_COLORS.lit }, { text: ';', color: CODE_COLORS.mut }],
      [{ text: '  for ', color: CODE_COLORS.kw }, { text: '(const w of adj[u]) visit(u, w);', color: CODE_COLORS.mut }],
      [{ text: '  if ', color: CODE_COLORS.kw }, { text: '(dist[w] !== ', color: CODE_COLORS.mut }, { text: '-1', color: CODE_COLORS.lit }, { text: ' && w !== par[u])', color: CODE_COLORS.mut }],
      [{ text: '    best = Math.', color: CODE_COLORS.mut }, { text: 'min', color: CODE_COLORS.id }, { text: '(best, dist[u] + dist[w] + ', color: CODE_COLORS.mut }, { text: '1', color: CODE_COLORS.lit }, { text: ');', color: CODE_COLORS.mut }],
      [{ text: '  return ', color: CODE_COLORS.kw }, { text: 'Number.isFinite(best) ? best : -1;', color: CODE_COLORS.mut }],
      [{ text: '}', color: CODE_COLORS.mut }],
    ],
  },
  cpp: {
    label: 'C++',
    runtime: '4 ms',
    memory: '12.8 MB',
    lines: [
      [{ text: 'int ', color: CODE_COLORS.kw }, { text: 'shortestCycle', color: CODE_COLORS.id }, { text: '(int n, vector<vector<int>>& adj) {', color: CODE_COLORS.mut }],
      [{ text: '  queue<int> q; q.push(s); dist[s] = ', color: CODE_COLORS.mut }, { text: '0', color: CODE_COLORS.lit }, { text: ';', color: CODE_COLORS.mut }],
      [{ text: '  for ', color: CODE_COLORS.kw }, { text: '(int w : adj[u]) visit(u, w);', color: CODE_COLORS.mut }],
      [{ text: '  if ', color: CODE_COLORS.kw }, { text: '(dist[w] != ', color: CODE_COLORS.mut }, { text: '-1', color: CODE_COLORS.lit }, { text: ' && w != par[u])', color: CODE_COLORS.mut }],
      [{ text: '    best = min(best, dist[u] + dist[w] + ', color: CODE_COLORS.mut }, { text: '1', color: CODE_COLORS.lit }, { text: ');', color: CODE_COLORS.mut }],
      [{ text: '  return ', color: CODE_COLORS.kw }, { text: 'best == INT_MAX ? -1 : best;', color: CODE_COLORS.mut }],
      [{ text: '}', color: CODE_COLORS.mut }],
    ],
  },
  python: {
    label: 'Python',
    runtime: '38 ms',
    memory: '16.5 MB',
    lines: [
      [{ text: 'def ', color: CODE_COLORS.kw }, { text: 'shortest_cycle', color: CODE_COLORS.id }, { text: '(n, edges):', color: CODE_COLORS.mut }],
      [{ text: '  q = deque([s]); dist[s] = ', color: CODE_COLORS.mut }, { text: '0', color: CODE_COLORS.lit }],
      [{ text: '  for ', color: CODE_COLORS.kw }, { text: 'w in adj[u]: visit(u, w)', color: CODE_COLORS.mut }],
      [{ text: '  if ', color: CODE_COLORS.kw }, { text: 'dist[w] != ', color: CODE_COLORS.mut }, { text: '-1', color: CODE_COLORS.lit }, { text: ' and w != par[u]:', color: CODE_COLORS.mut }],
      [{ text: '    best = min(best, dist[u] + dist[w] + ', color: CODE_COLORS.mut }, { text: '1', color: CODE_COLORS.lit }, { text: ')', color: CODE_COLORS.mut }],
      [{ text: '  return ', color: CODE_COLORS.kw }, { text: 'best if best < 10**9 else -1', color: CODE_COLORS.mut }],
      [{ text: '# O(V * (V + E)) deterministic BFS', color: CODE_COLORS.num }],
    ],
  },
  java: {
    label: 'Java',
    runtime: '11 ms',
    memory: '41.2 MB',
    lines: [
      [{ text: 'int ', color: CODE_COLORS.kw }, { text: 'findShortestCycle', color: CODE_COLORS.id }, { text: '(int n, int[][] edges) {', color: CODE_COLORS.mut }],
      [{ text: '  Queue<Integer> q = new ArrayDeque<>();', color: CODE_COLORS.mut }],
      [{ text: '  for ', color: CODE_COLORS.kw }, { text: '(int w : adj[u]) visit(u, w);', color: CODE_COLORS.mut }],
      [{ text: '  if ', color: CODE_COLORS.kw }, { text: '(dist[w] != ', color: CODE_COLORS.mut }, { text: '-1', color: CODE_COLORS.lit }, { text: ' && w != par[u])', color: CODE_COLORS.mut }],
      [{ text: '    best = Math.min(best, dist[u] + dist[w] + ', color: CODE_COLORS.mut }, { text: '1', color: CODE_COLORS.lit }, { text: ');', color: CODE_COLORS.mut }],
      [{ text: '  return ', color: CODE_COLORS.kw }, { text: 'best == Integer.MAX_VALUE ? -1 : best;', color: CODE_COLORS.mut }],
      [{ text: '}', color: CODE_COLORS.mut }],
    ],
  },
  rust: {
    label: 'Rust',
    runtime: '3 ms',
    memory: '2.4 MB',
    lines: [
      [{ text: 'pub fn ', color: CODE_COLORS.kw }, { text: 'shortest_cycle', color: CODE_COLORS.id }, { text: '(n: usize, edges: Vec<Vec<i32>>) -> i32 {', color: CODE_COLORS.mut }],
      [{ text: '  let mut ', color: CODE_COLORS.kw }, { text: 'q = VecDeque::from([s]);', color: CODE_COLORS.mut }],
      [{ text: '  for ', color: CODE_COLORS.kw }, { text: '&w in &adj[u] { visit(u, w); }', color: CODE_COLORS.mut }],
      [{ text: '  if ', color: CODE_COLORS.kw }, { text: 'dist[w] != ', color: CODE_COLORS.mut }, { text: '-1', color: CODE_COLORS.lit }, { text: ' && w != par[u] {', color: CODE_COLORS.mut }],
      [{ text: '    best = best.min(dist[u] + dist[w] + ', color: CODE_COLORS.mut }, { text: '1', color: CODE_COLORS.lit }, { text: '); }', color: CODE_COLORS.mut }],
      [{ text: '  if ', color: CODE_COLORS.kw }, { text: 'best == i32::MAX { -1 } else { best }', color: CODE_COLORS.mut }],
      [{ text: '}', color: CODE_COLORS.mut }],
    ],
  },
};

const BFS_FRAMES = [
  { label: 'STEP 01 / 06', queue: 'Q: [1]', best: 'BEST: ∞', line: 0, note: '// root s = 1', nodes: [1], activeNodes: [1], edges: [] as string[], activeEdges: [] as string[], passed: 2 },
  { label: 'STEP 02 / 06', queue: 'Q: [0, 2]', best: 'BEST: ∞', line: 1, note: '// seed frontier', nodes: [0, 1, 2], activeNodes: [2], edges: ['e-01', 'e-12'], activeEdges: ['e-12'], passed: 4 },
  { label: 'STEP 03 / 06', queue: 'Q: [2, 3]', best: 'BEST: ∞', line: 2, note: '// expand neighbors', nodes: [0, 1, 2, 3], activeNodes: [3], edges: ['e-01', 'e-12', 'e-31'], activeEdges: ['e-31'], passed: 6 },
  { label: 'STEP 04 / 06', queue: 'Q: [3]', best: 'BEST: ∞', line: 3, note: '// w=3 already seen', nodes: [1, 2, 3], activeNodes: [2, 3], edges: ['e-12', 'e-31'], activeEdges: ['e-23'], passed: 8 },
  { label: 'STEP 05 / 06', queue: 'Q: []', best: 'BEST: 3', line: 4, note: '// 1 + 1 + 1 = 3', nodes: [1, 2, 3], activeNodes: [1, 2, 3], edges: [] as string[], activeEdges: ['e-12', 'e-23', 'e-31'], passed: 10 },
  { label: 'STEP 06 / 06', queue: 'DONE', best: 'BEST: 3', line: 5, note: '→ 3', nodes: [1, 2, 3], activeNodes: [1, 2, 3], edges: [] as string[], activeEdges: ['e-12', 'e-23', 'e-31'], passed: 12 },
];

const RUNTIMES = [
  { key: 'rust', lang: 'RUST', ms: '3 ms', mem: '2.4 MB', pct: '20%', color: '#F1F0EC', delay: 220 },
  { key: 'cpp', lang: 'C++', ms: '4 ms', mem: '12.8 MB', pct: '28%', color: '#E04F33', delay: 360 },
  { key: 'go', lang: 'GO', ms: '8 ms', mem: '18.1 MB', pct: '46%', color: '#D6D3CE', delay: 560 },
  { key: 'typescript', lang: 'TS', ms: '14 ms', mem: '36.4 MB', pct: '68%', color: '#9A9893', delay: 820 },
  { key: 'python', lang: 'PYTHON', ms: '38 ms', mem: '16.5 MB', pct: '98%', color: '#6E6D68', delay: 1120 },
];

const GRAPH_EDGES = [
  { id: 'e-01', x1: 66, y1: 40, x2: 138, y2: 22 },
  { id: 'e-04', x1: 66, y1: 40, x2: 86, y2: 106 },
  { id: 'e-12', x1: 138, y1: 22, x2: 214, y2: 52 },
  { id: 'e-23', x1: 214, y1: 52, x2: 162, y2: 106 },
  { id: 'e-31', x1: 162, y1: 106, x2: 138, y2: 22 },
  { id: 'e-43', x1: 86, y1: 106, x2: 162, y2: 106 },
];

const GRAPH_NODES = [
  { id: 0, x: 66, y: 40 },
  { id: 1, x: 138, y: 22 },
  { id: 2, x: 214, y: 52 },
  { id: 3, x: 162, y: 106 },
  { id: 4, x: 86, y: 106 },
];

function asHtmlEl(node: unknown): HTMLElement | null {
  return typeof HTMLElement !== 'undefined' && node instanceof HTMLElement ? node : null;
}

function injectExecKeyframes() {
  if (typeof document === 'undefined' || document.getElementById('ca-exec-keyframes')) return;
  const tag = document.createElement('style');
  tag.id = 'ca-exec-keyframes';
  tag.textContent = `
    @keyframes caDashFlow { to { stroke-dashoffset: -24; } }
    @keyframes caCaretBlink { 0%, 48% { opacity: 1; } 50%, 100% { opacity: 0; } }
    @keyframes caPulseSq { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
    .ca-exec-dash { stroke-dasharray: 6 6; animation: caDashFlow 1.1s linear infinite; }
    .ca-exec-caret { display: inline-block; width: 2px; height: 10px; background: #E04F33; margin-left: 4px; vertical-align: middle; animation: caCaretBlink 0.9s steps(1) infinite; }
    .ca-exec-pulse { animation: caPulseSq 1s ease-in-out infinite; }
    @media (prefers-reduced-motion: reduce) {
      .ca-exec-dash, .ca-exec-caret, .ca-exec-pulse { animation: none; }
    }
  `;
  document.head.appendChild(tag);
}

interface ExecutionEngineSectionProps {
  isWide: boolean;
  onLayoutY: (y: number) => void;
  frameRef: React.RefObject<View>;
}

export function ExecutionEngineSection({ isWide, onLayoutY, frameRef }: ExecutionEngineSectionProps) {
  const [mockLang, setMockLang] = useState<MockLang>('typescript');
  const [mockTab, setMockTab] = useState<MockTab>('problem');
  const [stepIdx, setStepIdx] = useState(5);
  const [runKey, setRunKey] = useState(0);
  const [raceDone, setRaceDone] = useState(RUNTIMES.length);
  const [raceLog, setRaceLog] = useState('[0.038s] all 5 judge0 sandboxes passed 12/12');
  const [verdictMode, setVerdictMode] = useState<'submit' | 'run'>('submit');
  const sectionRef = useRef<View | null>(null);
  const inViewRef = useRef(true);

  const activeMock = MOCK_CODE[mockLang];
  const frame = BFS_FRAMES[stepIdx];

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    injectExecKeyframes();
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setStepIdx(5);
      setRaceDone(RUNTIMES.length);
      setRaceLog('[0.038s] all 5 judge0 sandboxes passed 12/12');
      return;
    }

    const el = asHtmlEl(sectionRef.current);
    const observer =
      typeof IntersectionObserver !== 'undefined' && el
        ? new IntersectionObserver(
            (entries) => {
              inViewRef.current = entries.some((e) => e.isIntersecting);
            },
            { threshold: 0.12 },
          )
        : null;
    if (observer && el) observer.observe(el);

    const timeouts: number[] = [];
    const launchRace = () => {
      timeouts.forEach((id) => window.clearTimeout(id));
      timeouts.length = 0;
      setRaceDone(0);
      setRaceLog('[0.001s] spawning 5 judge0 containers...');
      RUNTIMES.forEach((rt, idx) => {
        const id = window.setTimeout(() => {
          setRaceDone(idx + 1);
          setRaceLog(
            idx === RUNTIMES.length - 1
              ? '[0.038s] all 5 sandboxes passed 12/12'
              : `[0.00${idx + 2}s] ${rt.lang.toLowerCase()} passed 12/12 · ${rt.ms}`,
          );
        }, rt.delay);
        timeouts.push(id);
      });
    };

    let current = 0;
    setStepIdx(0);
    launchRace();

    const interval = window.setInterval(() => {
      if (!inViewRef.current) return;
      current = (current + 1) % BFS_FRAMES.length;
      setStepIdx(current);
      if (current === 0) launchRace();
    }, 1250);

    return () => {
      window.clearInterval(interval);
      timeouts.forEach((id) => window.clearTimeout(id));
      observer?.disconnect();
    };
  }, [runKey]);

  // Restrained 3D perspective tilt on web mouse hover (max ±2.4deg)
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia?.('(pointer: coarse)').matches) return;
    const el = asHtmlEl(frameRef.current);
    if (!el) return;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;
      el.style.transition = 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)';
      el.style.transform = `perspective(1100px) rotateX(${(-py * 2.4).toFixed(2)}deg) rotateY(${(px * 2.8).toFixed(2)}deg)`;
    };
    const onLeave = () => {
      el.style.transition = 'transform 380ms cubic-bezier(0.16, 1, 0.3, 1)';
      el.style.transform = 'perspective(1100px) rotateX(0deg) rotateY(0deg)';
    };
    el.addEventListener('pointermove', onMove, { passive: true });
    el.addEventListener('pointerleave', onLeave, { passive: true });
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      el.style.transform = '';
      el.style.transition = '';
    };
  }, [frameRef]);

  const replay = (mode: 'run' | 'submit') => {
    setVerdictMode(mode);
    setRunKey((k) => k + 1);
  };

  return (
    <View
      ref={sectionRef}
      onLayout={(e) => onLayoutY(e.nativeEvent.layout.y)}
      style={styles.sectionWrap}
    >
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionEyebrow}>02 — EXECUTION ENGINE</Text>
        <Text style={styles.sectionTitle}>Watch every algorithm run</Text>
        <Text style={styles.sectionSub}>
          Synchronized BFS traversal, parallel multi-runtime latency benchmarks, and deterministic
          12-case verdicts in one tactile preview.
        </Text>
      </View>

      <View ref={frameRef} style={styles.frame}>
        <View style={styles.topBar}>
          <View style={styles.topLeft}>
            <SectorNodeMark size={18} />
            {(['problem', 'editorial', 'submissions'] as MockTab[]).map((tabKey) => {
              const active = mockTab === tabKey;
              return (
                <Pressable
                  key={tabKey}
                  onPress={() => setMockTab(tabKey)}
                  style={[styles.topTab, active && styles.topTabActive]}
                >
                  <Text style={[styles.topTabText, active && styles.topTabTextActive]}>
                    {tabKey === 'problem'
                      ? 'Problem'
                      : tabKey === 'editorial'
                        ? 'Editorial'
                        : 'Verdicts'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.topRight}>
            <View style={styles.diffTag}>
              <Text style={styles.diffTagText}>MEDIUM · GRAPH BFS</Text>
            </View>
            <View style={styles.stepChip}>
              {Platform.OS === 'web' ? (
                <span className="ca-exec-pulse" style={{ width: 6, height: 6, background: '#E04F33', display: 'inline-block' }} />
              ) : (
                <View style={styles.liveDotNative} />
              )}
              <Text style={styles.stepChipText}>{frame.label}</Text>
            </View>
          </View>
        </View>

        <View style={[styles.split, !isWide && styles.splitStack]}>
          {/* Left Pane: Animated BFS Graph (A) + Mini Runtime Race (B) */}
          <View style={[styles.leftPane, !isWide && styles.leftPaneStack]}>
            <View style={{ gap: 6 }}>
              <Text style={styles.probTitle}>2608. Shortest Cycle in a Graph</Text>
              <Text style={styles.probCopy}>
                {mockTab === 'problem'
                  ? 'Given a bi-directional graph with n vertices, find the length of the shortest cycle, or return -1 if acyclic.'
                  : mockTab === 'editorial'
                    ? 'Run BFS from each root tracking parent pointers. Encountering visited neighbor w != parent[u] closes a cycle.'
                    : 'All 12 sample & hidden test cases execute inside isolated Judge0 sandboxes with memory/time limits.'}
              </Text>
            </View>

            <View style={styles.graphCard}>
              {Platform.OS === 'web' ? (
                <svg width="100%" height="124" viewBox="0 0 280 128" style={{ display: 'block' }}>
                  {GRAPH_EDGES.map((e) => {
                    const isActive = frame.activeEdges.includes(e.id);
                    const isVisited = frame.edges.includes(e.id);
                    return (
                      <line
                        key={e.id}
                        x1={e.x1}
                        y1={e.y1}
                        x2={e.x2}
                        y2={e.y2}
                        className={isActive ? 'ca-exec-dash' : undefined}
                        stroke={
                          isActive
                            ? '#E04F33'
                            : isVisited
                              ? '#F1F0EC'
                              : 'rgba(241,240,236,0.22)'
                        }
                        strokeWidth={isActive ? 2.2 : isVisited ? 1.8 : 1.4}
                        style={{ transition: 'stroke 240ms ease' }}
                      />
                    );
                  })}
                  {GRAPH_NODES.map((n) => {
                    const isActive = frame.activeNodes.includes(n.id);
                    const isVisited = frame.nodes.includes(n.id);
                    return (
                      <g key={n.id}>
                        <circle
                          cx={n.x}
                          cy={n.y}
                          r="12"
                          fill={isActive ? '#2E1410' : isVisited ? '#1F1F24' : '#18181B'}
                          stroke={
                            isActive
                              ? '#E04F33'
                              : isVisited
                                ? '#F1F0EC'
                                : 'rgba(255,255,255,0.22)'
                          }
                          strokeWidth={isActive ? 2 : 1.4}
                          style={{ transition: 'fill 220ms ease, stroke 220ms ease' }}
                        />
                        <text
                          x={n.x}
                          y={n.y + 4}
                          textAnchor="middle"
                          fill="#F1F0EC"
                          fontSize="11"
                          fontWeight="700"
                          fontFamily="monospace"
                        >
                          {n.id}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              ) : (
                <Text style={styles.nativeFallback}>Shortest Cycle · 1 → 2 → 3 → 1 (len 3)</Text>
              )}

              <View style={styles.graphTelemetry}>
                <Text style={styles.telemetryText}>{frame.queue}</Text>
                <Text style={styles.telemetryBest}>{frame.best}</Text>
              </View>
            </View>

            {/* Concept B: Compact Parallel Runtime Race */}
            <View style={styles.raceCard}>
              <View style={styles.raceHead}>
                <Text style={styles.raceLabel}>RUNTIME LATENCY // 5 CONTAINERS</Text>
                <Text style={styles.raceCount}>{raceDone} / 5</Text>
              </View>
              <View style={styles.raceList}>
                {RUNTIMES.map((rt, idx) => {
                  const done = idx < raceDone;
                  return (
                    <View key={rt.key} style={styles.raceRow}>
                      <Text
                        style={[
                          styles.raceLang,
                          rt.key === mockLang && styles.raceLangSelected,
                        ]}
                      >
                        {rt.lang}
                      </Text>
                      <View style={styles.raceTrack}>
                        <View
                          style={[
                            styles.raceFill,
                            {
                              width: (done ? rt.pct : '0%') as never,
                              backgroundColor: rt.color,
                            },
                          ]}
                        />
                      </View>
                      <Text style={styles.raceMeta}>
                        {done ? `${rt.ms} · ${rt.mem}` : 'queued'}
                      </Text>
                    </View>
                  );
                })}
              </View>
              <View style={styles.raceLogRow}>
                <Text style={styles.raceLogText} numberOfLines={1}>
                  {raceLog}
                </Text>
                {Platform.OS === 'web' ? <span className="ca-exec-caret" /> : null}
              </View>
            </View>
          </View>

          {/* Right Pane: Language Switcher + Synced Carbon Code + 12-Case Strip */}
          <View style={styles.rightPane}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.langScroll}
              contentContainerStyle={styles.langRow}
            >
              {(Object.keys(MOCK_CODE) as MockLang[]).map((langKey) => {
                const active = mockLang === langKey;
                return (
                  <Pressable
                    key={langKey}
                    onPress={() => {
                      setMockLang(langKey);
                      replay('run');
                    }}
                    style={[styles.langBtn, active && styles.langBtnActive]}
                  >
                    <Text style={[styles.langText, active && styles.langTextActive]}>
                      {MOCK_CODE[langKey].label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.codeBox}>
              {activeMock.lines.map((lineTokens, idx) => {
                const isActive = idx === frame.line;
                return (
                  <View
                    key={idx}
                    style={[styles.codeLine, isActive && styles.codeLineActive]}
                  >
                    <Text style={styles.lineNum}>{idx + 1}</Text>
                    <Text style={styles.codeTextRow}>
                      {lineTokens.map((tok, tIdx) => (
                        <Text key={tIdx} style={{ color: tok.color, fontFamily: 'monospace' }}>
                          {tok.text}
                        </Text>
                      ))}
                      {isActive ? (
                        <Text style={styles.inlineNote}>{`  ${frame.note}`}</Text>
                      ) : null}
                    </Text>
                  </View>
                );
              })}
            </View>

            {/* Lifted Verdict & 12-Case Runner Strip */}
            <View style={styles.verdictCard}>
              <View style={styles.verdictTop}>
                <View style={{ gap: 2, flex: 1 }}>
                  <Text
                    style={[
                      styles.verdictTitle,
                      frame.passed === 12 && styles.verdictTitlePass,
                    ]}
                  >
                    {frame.passed === 12
                      ? verdictMode === 'submit'
                        ? '✓ Accepted · 12 / 12 passed'
                        : '✓ Sample Run Passed · Output: 3'
                      : `Executing · ${frame.passed} / 12 passed`}
                  </Text>
                  <Text style={styles.verdictMeta}>
                    {activeMock.label} · {activeMock.runtime} · {activeMock.memory}
                  </Text>
                </View>

                <View style={styles.actionBtns}>
                  <Pressable onPress={() => replay('run')} style={styles.runBtn}>
                    <Icon name="play" size={10} color="#F1F0EC" />
                    <Text style={styles.runText}>Run</Text>
                  </Pressable>
                  <Pressable onPress={() => replay('submit')} style={styles.submitBtn}>
                    <Text style={styles.submitText}>Submit</Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.casesRow}>
                {Array.from({ length: 12 }).map((_, idx) => {
                  const bg =
                    idx < frame.passed
                      ? '#10B981'
                      : idx === frame.passed && frame.passed < 12
                        ? '#E04F33'
                        : '#222226';
                  return <View key={idx} style={[styles.caseCell, { backgroundColor: bg }]} />;
                })}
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
  sectionEyebrow: {
    color: '#8A8883',
    fontFamily: 'monospace',
    fontSize: 11,
    fontWeight: '500',
    letterSpacing: 1.4,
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
  frame: {
    backgroundColor: 'rgba(19, 19, 22, 0.96)',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.11)',
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? ({
          transformStyle: 'preserve-3d',
          backdropFilter: 'blur(12px)',
          boxShadow: '0 26px 64px rgba(0, 0, 0, 0.62)',
        } as object)
      : {}),
  },
  topBar: {
    minHeight: 46,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#0D0D0F',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topTab: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 3,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  topTabActive: {
    backgroundColor: '#1B1B1F',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  topTabText: {
    color: '#8A8883',
    fontSize: 12,
    fontWeight: '600',
  },
  topTabTextActive: {
    color: '#F1F0EC',
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  diffTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  diffTagText: {
    color: '#A8A6A1',
    fontFamily: 'monospace',
    fontSize: 10.5,
    fontWeight: '500',
    letterSpacing: 0.6,
  },
  stepChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveDotNative: {
    width: 6,
    height: 6,
    backgroundColor: '#E04F33',
  },
  stepChipText: {
    color: '#F1F0EC',
    fontFamily: 'monospace',
    fontSize: 11,
    fontWeight: '600',
  },
  split: {
    flexDirection: 'row',
  },
  splitStack: {
    flexDirection: 'column',
  },
  leftPane: {
    flex: 1,
    padding: 18,
    gap: 14,
    borderRightWidth: 1,
    borderRightColor: 'rgba(255, 255, 255, 0.08)',
  },
  leftPaneStack: {
    borderRightWidth: 0,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  probTitle: {
    color: '#F1F0EC',
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  probCopy: {
    color: '#9A9893',
    fontSize: 13,
    lineHeight: 19,
  },
  graphCard: {
    backgroundColor: '#0B0B0D',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 12,
    gap: 8,
    ...(Platform.OS === 'web'
      ? ({
          transform: 'translateZ(18px)',
          boxShadow: '0 14px 28px rgba(0, 0, 0, 0.45)',
        } as object)
      : {}),
  },
  nativeFallback: {
    color: '#F1F0EC',
    fontFamily: 'monospace',
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: 18,
  },
  graphTelemetry: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
  },
  telemetryText: {
    color: '#9A9893',
    fontFamily: 'monospace',
    fontSize: 11,
  },
  telemetryBest: {
    color: '#F1F0EC',
    fontFamily: 'monospace',
    fontSize: 11,
    fontWeight: '700',
  },
  raceCard: {
    backgroundColor: '#0B0B0D',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 12,
    gap: 8,
  },
  raceHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  raceLabel: {
    color: '#8A8883',
    fontFamily: 'monospace',
    fontSize: 10,
    letterSpacing: 0.9,
  },
  raceCount: {
    color: '#F1F0EC',
    fontFamily: 'monospace',
    fontSize: 10.5,
    fontWeight: '600',
  },
  raceList: {
    gap: 6,
  },
  raceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  raceLang: {
    width: 48,
    color: '#8A8883',
    fontFamily: 'monospace',
    fontSize: 10.5,
  },
  raceLangSelected: {
    color: '#F1F0EC',
    fontWeight: '700',
  },
  raceTrack: {
    flex: 1,
    height: 6,
    borderRadius: 1,
    backgroundColor: '#1B1B20',
    overflow: 'hidden',
  },
  raceFill: {
    height: '100%',
    borderRadius: 1,
    ...(Platform.OS === 'web'
      ? ({ transition: 'width 520ms cubic-bezier(0.22, 1, 0.36, 1)' } as object)
      : {}),
  },
  raceMeta: {
    width: 96,
    textAlign: 'right',
    color: '#9A9893',
    fontFamily: 'monospace',
    fontSize: 10,
  },
  raceLogRow: {
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
    flexDirection: 'row',
    alignItems: 'center',
  },
  raceLogText: {
    color: '#8A8883',
    fontFamily: 'monospace',
    fontSize: 10,
    flexShrink: 1,
  },
  rightPane: {
    flex: 1.25,
    padding: 18,
    gap: 14,
    backgroundColor: '#0B0B0D',
  },
  langScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  langRow: {
    gap: 6,
    alignItems: 'center',
  },
  langBtn: {
    height: 29,
    paddingHorizontal: 11,
    borderRadius: 3,
    backgroundColor: '#141418',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    justifyContent: 'center',
    alignItems: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  langBtnActive: {
    backgroundColor: '#F1F0EC',
    borderColor: '#F1F0EC',
  },
  langText: {
    color: '#8A8883',
    fontSize: 11.5,
    fontWeight: '600',
  },
  langTextActive: {
    color: '#0F0F11',
    fontWeight: '700',
  },
  codeBox: {
    flex: 1,
    backgroundColor: '#08080A',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: 14,
    justifyContent: 'center',
    gap: 4,
    minHeight: 204,
  },
  codeLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderLeftWidth: 2,
    borderLeftColor: 'transparent',
    ...(Platform.OS === 'web'
      ? ({ transition: 'background-color 220ms ease, border-color 220ms ease' } as object)
      : {}),
  },
  codeLineActive: {
    backgroundColor: 'rgba(224, 79, 51, 0.12)',
    borderLeftColor: '#E04F33',
  },
  lineNum: {
    width: 16,
    color: '#52525B',
    fontFamily: 'monospace',
    fontSize: 11.5,
    textAlign: 'right',
  },
  codeTextRow: {
    flex: 1,
    fontFamily: 'monospace',
    fontSize: 12,
    lineHeight: 18,
  },
  inlineNote: {
    color: '#E04F33',
    fontFamily: 'monospace',
    fontSize: 11,
  },
  verdictCard: {
    backgroundColor: '#121216',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    padding: 12,
    gap: 10,
    ...(Platform.OS === 'web'
      ? ({
          transform: 'translateZ(24px)',
          boxShadow: '0 16px 34px rgba(0, 0, 0, 0.52)',
        } as object)
      : {}),
  },
  verdictTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  verdictTitle: {
    color: '#F1F0EC',
    fontFamily: 'monospace',
    fontSize: 12.5,
    fontWeight: '700',
  },
  verdictTitlePass: {
    color: '#10B981',
  },
  verdictMeta: {
    color: '#8A8883',
    fontFamily: 'monospace',
    fontSize: 11,
  },
  actionBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  runBtn: {
    height: 30,
    paddingHorizontal: 11,
    borderRadius: 3,
    backgroundColor: '#1B1B20',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  runText: {
    color: '#F1F0EC',
    fontSize: 11.5,
    fontWeight: '600',
  },
  submitBtn: {
    height: 30,
    paddingHorizontal: 14,
    borderRadius: 3,
    backgroundColor: '#F1F0EC',
    justifyContent: 'center',
    alignItems: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  submitText: {
    color: '#0F0F11',
    fontSize: 11.5,
    fontWeight: '700',
  },
  casesRow: {
    flexDirection: 'row',
    gap: 4,
  },
  caseCell: {
    flex: 1,
    height: 9,
    borderRadius: 1.5,
    ...(Platform.OS === 'web' ? ({ transition: 'background-color 220ms ease' } as object) : {}),
  },
});

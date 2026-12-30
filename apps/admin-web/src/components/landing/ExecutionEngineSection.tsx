'use client';

import { useEffect, useRef, useState } from 'react';

type MockLang = 'typescript' | 'cpp' | 'python' | 'java' | 'rust';
type MockTab = 'problem' | 'editorial' | 'submissions';

interface CodeLine {
  tokens: Array<{ text: string; tone: 'kw' | 'id' | 'mut' | 'lit' | 'num' }>;
}

const SNIPPETS: Record<MockLang, { label: string; runtime: string; memory: string; lines: CodeLine[] }> = {
  typescript: {
    label: 'TypeScript',
    runtime: '14 ms',
    memory: '36.4 MB',
    lines: [
      { tokens: [{ text: 'function ', tone: 'kw' }, { text: 'shortestCycle', tone: 'id' }, { text: '(n: number, edges: number[][]) {', tone: 'mut' }] },
      { tokens: [{ text: '  const ', tone: 'kw' }, { text: 'q = [s]; dist[s] = ', tone: 'mut' }, { text: '0', tone: 'lit' }, { text: ';', tone: 'mut' }] },
      { tokens: [{ text: '  for ', tone: 'kw' }, { text: '(const w of adj[u]) visit(u, w);', tone: 'mut' }] },
      { tokens: [{ text: '  if ', tone: 'kw' }, { text: '(dist[w] !== ', tone: 'mut' }, { text: '-1', tone: 'lit' }, { text: ' && w !== par[u])', tone: 'mut' }] },
      { tokens: [{ text: '    best = Math.', tone: 'mut' }, { text: 'min', tone: 'id' }, { text: '(best, dist[u] + dist[w] + ', tone: 'mut' }, { text: '1', tone: 'lit' }, { text: ');', tone: 'mut' }] },
      { tokens: [{ text: '  return ', tone: 'kw' }, { text: 'Number.isFinite(best) ? best : -1;', tone: 'mut' }] },
      { tokens: [{ text: '}', tone: 'mut' }] },
    ],
  },
  cpp: {
    label: 'C++',
    runtime: '4 ms',
    memory: '12.8 MB',
    lines: [
      { tokens: [{ text: 'int ', tone: 'kw' }, { text: 'shortestCycle', tone: 'id' }, { text: '(int n, vector<vector<int>>& adj) {', tone: 'mut' }] },
      { tokens: [{ text: '  queue<int> q; q.push(s); dist[s] = ', tone: 'mut' }, { text: '0', tone: 'lit' }, { text: ';', tone: 'mut' }] },
      { tokens: [{ text: '  for ', tone: 'kw' }, { text: '(int w : adj[u]) visit(u, w);', tone: 'mut' }] },
      { tokens: [{ text: '  if ', tone: 'kw' }, { text: '(dist[w] != ', tone: 'mut' }, { text: '-1', tone: 'lit' }, { text: ' && w != par[u])', tone: 'mut' }] },
      { tokens: [{ text: '    best = min(best, dist[u] + dist[w] + ', tone: 'mut' }, { text: '1', tone: 'lit' }, { text: ');', tone: 'mut' }] },
      { tokens: [{ text: '  return ', tone: 'kw' }, { text: 'best == INT_MAX ? -1 : best;', tone: 'mut' }] },
      { tokens: [{ text: '}', tone: 'mut' }] },
    ],
  },
  python: {
    label: 'Python',
    runtime: '38 ms',
    memory: '16.5 MB',
    lines: [
      { tokens: [{ text: 'def ', tone: 'kw' }, { text: 'shortest_cycle', tone: 'id' }, { text: '(n, edges):', tone: 'mut' }] },
      { tokens: [{ text: '  q = deque([s]); dist[s] = ', tone: 'mut' }, { text: '0', tone: 'lit' }] },
      { tokens: [{ text: '  for ', tone: 'kw' }, { text: 'w in adj[u]: visit(u, w)', tone: 'mut' }] },
      { tokens: [{ text: '  if ', tone: 'kw' }, { text: 'dist[w] != ', tone: 'mut' }, { text: '-1', tone: 'lit' }, { text: ' and w != par[u]:', tone: 'mut' }] },
      { tokens: [{ text: '    best = min(best, dist[u] + dist[w] + ', tone: 'mut' }, { text: '1', tone: 'lit' }, { text: ')', tone: 'mut' }] },
      { tokens: [{ text: '  return ', tone: 'kw' }, { text: 'best if best < 10**9 else -1', tone: 'mut' }] },
      { tokens: [{ text: '# O(V * (V + E)) deterministic BFS', tone: 'num' }] },
    ],
  },
  java: {
    label: 'Java',
    runtime: '11 ms',
    memory: '41.2 MB',
    lines: [
      { tokens: [{ text: 'int ', tone: 'kw' }, { text: 'findShortestCycle', tone: 'id' }, { text: '(int n, int[][] edges) {', tone: 'mut' }] },
      { tokens: [{ text: '  Queue<Integer> q = new ArrayDeque<>();', tone: 'mut' }] },
      { tokens: [{ text: '  for ', tone: 'kw' }, { text: '(int w : adj[u]) visit(u, w);', tone: 'mut' }] },
      { tokens: [{ text: '  if ', tone: 'kw' }, { text: '(dist[w] != ', tone: 'mut' }, { text: '-1', tone: 'lit' }, { text: ' && w != par[u])', tone: 'mut' }] },
      { tokens: [{ text: '    best = Math.min(best, dist[u] + dist[w] + ', tone: 'mut' }, { text: '1', tone: 'lit' }, { text: ');', tone: 'mut' }] },
      { tokens: [{ text: '  return ', tone: 'kw' }, { text: 'best == Integer.MAX_VALUE ? -1 : best;', tone: 'mut' }] },
      { tokens: [{ text: '}', tone: 'mut' }] },
    ],
  },
  rust: {
    label: 'Rust',
    runtime: '3 ms',
    memory: '2.4 MB',
    lines: [
      { tokens: [{ text: 'pub fn ', tone: 'kw' }, { text: 'shortest_cycle', tone: 'id' }, { text: '(n: usize, edges: Vec<Vec<i32>>) -> i32 {', tone: 'mut' }] },
      { tokens: [{ text: '  let mut ', tone: 'kw' }, { text: 'q = VecDeque::from([s]);', tone: 'mut' }] },
      { tokens: [{ text: '  for ', tone: 'kw' }, { text: '&w in &adj[u] { visit(u, w); }', tone: 'mut' }] },
      { tokens: [{ text: '  if ', tone: 'kw' }, { text: 'dist[w] != ', tone: 'mut' }, { text: '-1', tone: 'lit' }, { text: ' && w != par[u] {', tone: 'mut' }] },
      { tokens: [{ text: '    best = best.min(dist[u] + dist[w] + ', tone: 'mut' }, { text: '1', tone: 'lit' }, { text: '); }', tone: 'mut' }] },
      { tokens: [{ text: '  if ', tone: 'kw' }, { text: 'best == i32::MAX { -1 } else { best }', tone: 'mut' }] },
      { tokens: [{ text: '}', tone: 'mut' }] },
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
  { key: 'rust', lang: 'RUST', ms: '3 ms', mem: '2.4 MB', pct: 20, color: '#F1F0EC', delay: 220 },
  { key: 'cpp', lang: 'C++', ms: '4 ms', mem: '12.8 MB', pct: 28, color: '#E04F33', delay: 360 },
  { key: 'go', lang: 'GO', ms: '8 ms', mem: '18.1 MB', pct: 46, color: '#D6D3CE', delay: 560 },
  { key: 'typescript', lang: 'TS', ms: '14 ms', mem: '36.4 MB', pct: 68, color: '#9A9893', delay: 820 },
  { key: 'python', lang: 'PYTHON', ms: '38 ms', mem: '16.5 MB', pct: 98, color: '#6E6D68', delay: 1120 },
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

export function ExecutionEngineSection() {
  const [lang, setLang] = useState<MockLang>('typescript');
  const [tab, setTab] = useState<MockTab>('problem');
  const [stepIdx, setStepIdx] = useState(5);
  const [runKey, setRunKey] = useState(0);
  const [raceDone, setRaceDone] = useState<number>(RUNTIMES.length);
  const [raceLog, setRaceLog] = useState('[0.038s] all 5 judge0 sandboxes passed 12/12');
  const [verdictMode, setVerdictMode] = useState<'submit' | 'run'>('submit');
  const frameRef = useRef<HTMLDivElement | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const inViewRef = useRef(true);

  const activeCode = SNIPPETS[lang];
  const frame = BFS_FRAMES[stepIdx];

  // Auto-loop BFS trace + multi-runtime race while respecting prefers-reduced-motion
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setStepIdx(5);
      setRaceDone(RUNTIMES.length);
      setRaceLog('[0.038s] all 5 judge0 sandboxes passed 12/12');
      return;
    }

    const observer =
      typeof IntersectionObserver !== 'undefined' && sectionRef.current
        ? new IntersectionObserver(
            (entries) => {
              inViewRef.current = entries.some((e) => e.isIntersecting);
            },
            { threshold: 0.12 },
          )
        : null;
    if (observer && sectionRef.current) observer.observe(sectionRef.current);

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
              ? `[0.038s] all 5 sandboxes passed 12/12`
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

  // Restrained 3D perspective tilt on pointer move (desktop mouse only)
  useEffect(() => {
    const el = frameRef.current;
    if (!el || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia?.('(pointer: coarse)').matches) return;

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
  }, []);

  const replay = (mode: 'run' | 'submit') => {
    setVerdictMode(mode);
    setRunKey((k) => k + 1);
  };

  return (
    <section ref={sectionRef} id="ide" className="showcase-section exec-section">
      <div className="section-head">
        <span className="section-eyebrow">02 — EXECUTION ENGINE</span>
        <h2>Watch every algorithm run</h2>
        <p>
          Synchronized BFS traversal, parallel multi-runtime latency benchmarks, and deterministic
          12-case verdicts in one tactile preview.
        </p>
      </div>

      <div ref={frameRef} className="exec-frame gsap-ide">
        <div className="exec-topbar">
          <div className="exec-top-left">
            <img src="/icon.svg" alt="" width={18} height={18} />
            {(['problem', 'editorial', 'submissions'] as MockTab[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`exec-tab ${tab === t ? 'active' : ''}`}
              >
                {t === 'problem' ? 'Problem' : t === 'editorial' ? 'Editorial' : 'Verdicts'}
              </button>
            ))}
          </div>
          <div className="exec-top-right">
            <span className="exec-diff-tag">MEDIUM · GRAPH BFS</span>
            <span className="exec-step-chip">
              <span className="exec-live-sq" />
              {frame.label}
            </span>
          </div>
        </div>

        <div className="exec-grid">
          {/* LEFT PANE: Live BFS Graph Tracer (A) + Mini Runtime Race (B) */}
          <div className="exec-left">
            <div>
              <h3 className="exec-prob-title">2608. Shortest Cycle in a Graph</h3>
              <p className="exec-prob-desc">
                {tab === 'problem'
                  ? 'Given a bi-directional graph with n vertices, find the length of the shortest cycle, or return -1 if acyclic.'
                  : tab === 'editorial'
                    ? 'Run BFS from each root tracking parent pointers. Encountering visited neighbor w != parent[u] closes a cycle.'
                    : 'All 12 sample & hidden test cases execute inside isolated Judge0 sandboxes with memory/time limits.'}
              </p>
            </div>

            <div className="exec-graph-card exec-lift-soft">
              <svg width="100%" height="128" viewBox="0 0 280 128" className="exec-svg">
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
                      className={`exec-edge ${isActive ? 'active exec-dash' : isVisited ? 'visited' : ''}`}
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
                        className={`exec-node ${isActive ? 'active' : isVisited ? 'visited' : ''}`}
                      />
                      <text x={n.x} y={n.y + 4} textAnchor="middle" className="exec-node-txt">
                        {n.id}
                      </text>
                    </g>
                  );
                })}
              </svg>
              <div className="exec-graph-telemetry">
                <span>{frame.queue}</span>
                <span className="exec-graph-best">{frame.best}</span>
              </div>
            </div>

            {/* Concept B: Compact Parallel Multi-Runtime Latency Race */}
            <div className="exec-race-card">
              <div className="exec-race-head">
                <span>RUNTIME LATENCY // 5 CONTAINERS</span>
                <span className="exec-race-count">{raceDone} / 5</span>
              </div>
              <div className="exec-race-list">
                {RUNTIMES.map((rt, idx) => {
                  const done = idx < raceDone;
                  return (
                    <div key={rt.key} className="exec-race-row">
                      <span className={`exec-race-lang ${rt.key === lang ? 'selected' : ''}`}>
                        {rt.lang}
                      </span>
                      <div className="exec-race-track">
                        <div
                          className="exec-race-fill"
                          style={{
                            width: done ? `${rt.pct}%` : '0%',
                            background: rt.color,
                          }}
                        />
                      </div>
                      <span className="exec-race-meta">
                        {done ? `${rt.ms} · ${rt.mem}` : 'queued'}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="exec-race-log">
                <span>{raceLog}</span>
                <span className="exec-caret" />
              </div>
            </div>
          </div>

          {/* RIGHT PANE: Language Switcher + Synced Carbon Code + 12-Case Strip */}
          <div className="exec-right">
            <div className="exec-lang-row">
              {(Object.keys(SNIPPETS) as MockLang[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setLang(k);
                    replay('run');
                  }}
                  className={`exec-lang-btn ${lang === k ? 'active' : ''}`}
                >
                  {SNIPPETS[k].label}
                </button>
              ))}
            </div>

            <pre className="exec-code">
              {activeCode.lines.map((line, i) => {
                const isActive = i === frame.line;
                return (
                  <div key={i} className={`exec-code-line ${isActive ? 'active' : ''}`}>
                    <span className="exec-line-num">{i + 1}</span>
                    <span className="exec-code-content">
                      {line.tokens.map((tok, ti) => (
                        <span key={ti} className={`exec-tok-${tok.tone}`}>
                          {tok.text}
                        </span>
                      ))}
                      {isActive ? <span className="exec-inline-note"> {frame.note}</span> : null}
                    </span>
                  </div>
                );
              })}
            </pre>

            {/* Lifted Verdict & 12-Case Runner Strip (A + C depth lift) */}
            <div className="exec-verdict exec-lift-high">
              <div className="exec-verdict-top">
                <div className="exec-verdict-status">
                  <strong className={frame.passed === 12 ? 'is-pass' : ''}>
                    {frame.passed === 12
                      ? verdictMode === 'submit'
                        ? '✓ Accepted · 12 / 12 passed'
                        : '✓ Sample Run Passed · Output: 3'
                      : `Executing · ${frame.passed} / 12 passed`}
                  </strong>
                  <span>
                    {activeCode.label} · {activeCode.runtime} · {activeCode.memory}
                  </span>
                </div>
                <div className="row-gap">
                  <button
                    type="button"
                    className="exec-btn-ghost"
                    onClick={() => replay('run')}
                  >
                    ↻ Run
                  </button>
                  <button
                    type="button"
                    className="exec-btn-primary"
                    onClick={() => replay('submit')}
                  >
                    Submit
                  </button>
                </div>
              </div>
              <div className="exec-cases" aria-label="Test case execution progress">
                {Array.from({ length: 12 }).map((_, idx) => {
                  const state =
                    idx < frame.passed
                      ? 'pass'
                      : idx === frame.passed && frame.passed < 12
                        ? 'run'
                        : 'wait';
                  return <span key={idx} className={`exec-case ${state}`} />;
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

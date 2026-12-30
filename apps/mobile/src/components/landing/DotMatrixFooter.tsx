import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SectorNodeMark } from '../ui/SectorNodeMark';

declare const process: { env?: Record<string, string | undefined> } | undefined;

const API_BASE_URL = (process?.env?.EXPO_PUBLIC_API_URL ?? 'http://localhost:5000').replace(/\/$/, '');
const GITHUB_URL = 'https://github.com/Abhishek-18bit';
const LEETCODE_URL = 'https://leetcode.com/u/Abhishek_126/';
const CONTACT_EMAIL = 'abhishek1312v@gmail.com';

interface MatrixDot {
  bx: number;
  by: number;
  x: number;
  y: number;
}

interface DotMatrixFooterProps {
  isWide: boolean;
  onScrollTo: (section: 'ide' | 'practice' | 'enterprise') => void;
  onOpenAuth: () => void;
}

function asHtmlEl(node: unknown): HTMLElement | null {
  return typeof HTMLElement !== 'undefined' && node instanceof HTMLElement ? node : null;
}

function injectFooterKeyframes() {
  if (typeof document === 'undefined' || document.getElementById('ca-footer-keyframes')) return;
  const tag = document.createElement('style');
  tag.id = 'ca-footer-keyframes';
  tag.textContent = `
    @keyframes caStatusPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.42; } }
    .ca-status-pulse { animation: caStatusPulse 1.8s ease-in-out infinite; }
    .ca-ftr-social:hover { color: #F1F0EC !important; }
    .ca-ftr-link:hover { color: #F1F0EC !important; }
    @media (prefers-reduced-motion: reduce) { .ca-status-pulse { animation: none; } }
  `;
  document.head.appendChild(tag);
}

function GitHubGlyph() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}

function LeetCodeGlyph() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M13.483 0a1.374 1.374 0 0 0-.961.438L7.116 6.226l-3.854 4.126a5.266 5.266 0 0 0-1.209 2.104 5.35 5.35 0 0 0-.125.513 5.527 5.527 0 0 0 .062 2.362 5.83 5.83 0 0 0 .349 1.017 5.938 5.938 0 0 0 1.271 1.818l4.277 4.193.039.038c2.248 2.165 5.852 2.133 8.063-.074l2.396-2.392c.54-.54.54-1.414.003-1.955a1.378 1.378 0 0 0-1.951-.003l-2.396 2.392a3.021 3.021 0 0 1-4.205.038l-.02-.019-4.276-4.193c-.652-.64-.972-1.469-.948-2.263a2.68 2.68 0 0 1 .066-.523 2.545 2.545 0 0 1 .619-1.164L9.13 8.114c1.058-1.134 3.204-1.27 4.43-.278l3.501 2.831c.593.48 1.461.387 1.94-.207a1.384 1.384 0 0 0-.207-1.943l-3.5-2.831c-.8-.647-1.766-1.045-2.774-1.202l2.015-2.158A1.384 1.384 0 0 0 13.483 0Zm-2.866 12.815a1.38 1.38 0 0 0-1.38 1.382 1.38 1.38 0 0 0 1.38 1.382H20.79a1.38 1.38 0 0 0 1.38-1.382 1.38 1.38 0 0 0-1.38-1.382Z" />
    </svg>
  );
}

export function DotMatrixFooter({ isWide, onScrollTo, onOpenAuth }: DotMatrixFooterProps) {
  const footerRef = useRef<View | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [health, setHealth] = useState<'checking' | 'ok' | 'offline'>('checking');

  useEffect(() => {
    let active = true;
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    fetch(`${API_BASE_URL}/api/v1/health`, ctrl ? { signal: ctrl.signal } : undefined)
      .then((res) => {
        if (!active) return;
        setHealth(res.ok ? 'ok' : 'offline');
      })
      .catch(() => {
        if (!active) return;
        setHealth('offline');
      });
    return () => {
      active = false;
      ctrl?.abort();
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    injectFooterKeyframes();

    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let dots: MatrixDot[] = [];
    let logicalW = 1080;
    let logicalH = 210;
    const pointer = { x: -9999, y: -9999 };
    let rafId = 0;
    let time = 0;
    let inView = true;

    const buildDots = () => {
      const rect = wrap.getBoundingClientRect();
      logicalW = Math.max(320, Math.round(rect.width));
      logicalH = Math.round(Math.max(108, Math.min(230, logicalW * 0.185)));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(logicalW * dpr);
      canvas.height = Math.round(logicalH * dpr);
      canvas.style.width = `${logicalW}px`;
      canvas.style.height = `${logicalH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const off = document.createElement('canvas');
      off.width = logicalW;
      off.height = logicalH;
      const oCtx = off.getContext('2d');
      if (!oCtx) return;

      const fontSize = Math.round(Math.min(logicalH * 0.84, logicalW * 0.155));
      oCtx.fillStyle = '#fff';
      oCtx.font = `900 ${fontSize}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
      oCtx.textAlign = 'center';
      oCtx.textBaseline = 'middle';
      oCtx.fillText('CODEARENA', logicalW / 2, logicalH / 2 + fontSize * 0.04);

      const img = oCtx.getImageData(0, 0, logicalW, logicalH).data;
      const gap = logicalW < 640 ? 5 : 8;
      dots = [];
      for (let y = Math.floor(gap / 2); y < logicalH; y += gap) {
        for (let x = Math.floor(gap / 2); x < logicalW; x += gap) {
          if (img[(y * logicalW + x) * 4 + 3] > 110) {
            dots.push({ bx: x, by: y, x, y });
          }
        }
      }
    };

    const drawFrame = (staticOnly: boolean) => {
      ctx.clearRect(0, 0, logicalW, logicalH);
      const sweepCenter = staticOnly
        ? logicalW * 0.51
        : ((time * logicalW * 0.16) % (logicalW + logicalW * 0.45)) - logicalW * 0.22;

      const glow = ctx.createRadialGradient(
        sweepCenter,
        logicalH * 0.52,
        logicalW * 0.01,
        sweepCenter,
        logicalH * 0.52,
        logicalW * 0.22,
      );
      glow.addColorStop(0, 'rgba(224, 79, 51, 0.24)');
      glow.addColorStop(0.55, 'rgba(224, 79, 51, 0.08)');
      glow.addColorStop(1, 'rgba(15, 15, 17, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, logicalW, logicalH);

      const baseR = logicalW < 640 ? 1.15 : 1.7;
      const bandHalf = logicalW * 0.14;
      const magnetRadius = logicalW < 640 ? 56 : 92;

      for (let i = 0; i < dots.length; i += 1) {
        const d = dots[i];
        let tx = d.bx;
        let ty = d.by;
        let extra = 0;
        let near = false;

        if (!staticOnly) {
          const dx = d.bx - pointer.x;
          const dy = d.by - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < magnetRadius) {
            const f = 1 - dist / magnetRadius;
            const push = f * 12;
            const ang = Math.atan2(dy, dx);
            tx += Math.cos(ang) * push;
            ty += Math.sin(ang) * push;
            extra = f * 1.45;
            near = f > 0.22;
          }
        }

        d.x += (tx - d.x) * (staticOnly ? 1 : 0.22);
        d.y += (ty - d.y) * (staticOnly ? 1 : 0.22);

        const diag = d.bx + (d.by - logicalH * 0.5) * 0.55;
        const sw = Math.max(0, 1 - Math.abs(diag - sweepCenter) / bandHalf);
        const r = baseR + sw * 0.85 + extra;

        if (near) {
          ctx.fillStyle = '#E04F33';
        } else if (sw > 0.62) {
          ctx.fillStyle = `rgba(241, 240, 236, ${(0.55 + sw * 0.45).toFixed(2)})`;
        } else if (sw > 0.18) {
          ctx.fillStyle = `rgba(232, 165, 148, ${(0.24 + sw * 0.48).toFixed(2)})`;
        } else {
          ctx.fillStyle = 'rgba(241, 240, 236, 0.20)';
        }

        ctx.beginPath();
        ctx.arc(d.x, d.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    buildDots();
    if (reduced) {
      drawFrame(true);
      const onResizeStatic = () => {
        buildDots();
        drawFrame(true);
      };
      window.addEventListener('resize', onResizeStatic, { passive: true });
      return () => window.removeEventListener('resize', onResizeStatic);
    }

    const fEl = asHtmlEl(footerRef.current);
    const observer =
      typeof IntersectionObserver !== 'undefined' && fEl
        ? new IntersectionObserver(
            (entries) => {
              inView = entries.some((e) => e.isIntersecting);
            },
            { threshold: 0.05 },
          )
        : null;
    if (observer && fEl) observer.observe(fEl);

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
    };
    const onLeave = () => {
      pointer.x = -9999;
      pointer.y = -9999;
    };
    const onResize = () => buildDots();

    canvas.addEventListener('pointermove', onMove, { passive: true });
    canvas.addEventListener('pointerleave', onLeave, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    const loop = () => {
      if (inView) {
        time += 0.016;
        drawFrame(false);
      }
      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  const openUrl = (url: string) => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    void Linking.openURL(url);
  };

  return (
    <View ref={footerRef} style={styles.footerWrap}>
      <View style={styles.shell}>
        <View style={[styles.colsRow, !isWide && styles.colsStack]}>
          {/* Col 1: Brand + Socials */}
          <View style={[styles.col, isWide && styles.colBorderRight]}>
            <SectorNodeMark size={28} />
            <Text style={styles.tagline}>Competitive engineering, precision built.</Text>
            <View style={styles.socialsRow}>
              {Platform.OS === 'web' ? (
                <>
                  <a
                    href={GITHUB_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="GitHub"
                    className="ca-ftr-social"
                    style={{ color: '#8A8883', display: 'inline-flex', transition: 'color 150ms ease' }}
                  >
                    <GitHubGlyph />
                  </a>
                  <a
                    href={LEETCODE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="LeetCode"
                    className="ca-ftr-social"
                    style={{ color: '#8A8883', display: 'inline-flex', transition: 'color 150ms ease' }}
                  >
                    <LeetCodeGlyph />
                  </a>
                </>
              ) : (
                <>
                  <Pressable onPress={() => openUrl(GITHUB_URL)}>
                    <Text style={styles.linkText}>GitHub</Text>
                  </Pressable>
                  <Pressable onPress={() => openUrl(LEETCODE_URL)}>
                    <Text style={styles.linkText}>LeetCode</Text>
                  </Pressable>
                </>
              )}
            </View>
          </View>

          {/* Col 2: Platform */}
          <View style={[styles.col, isWide && styles.colBorderRight]}>
            <Text style={styles.colHead}>PLATFORM</Text>
            <Pressable onPress={() => onScrollTo('ide')} style={styles.linkBtn}>
              <Text style={styles.linkText}>Problems</Text>
            </Pressable>
            <Pressable onPress={() => onScrollTo('enterprise')} style={styles.linkBtn}>
              <Text style={styles.linkText}>Contests</Text>
            </Pressable>
            <Pressable onPress={() => onScrollTo('enterprise')} style={styles.linkBtn}>
              <Text style={styles.linkText}>1v1 Duels</Text>
            </Pressable>
            <Pressable onPress={() => onScrollTo('practice')} style={styles.linkBtn}>
              <Text style={styles.linkText}>Study Tracks</Text>
            </Pressable>
          </View>

          {/* Col 3: Organization */}
          <View style={[styles.col, isWide && styles.colBorderRight]}>
            <Text style={styles.colHead}>ORGANIZATION</Text>
            <Pressable onPress={() => onScrollTo('enterprise')} style={styles.linkBtn}>
              <Text style={styles.linkText}>Classrooms</Text>
            </Pressable>
            <Pressable onPress={() => onScrollTo('enterprise')} style={styles.linkBtn}>
              <Text style={styles.linkText}>Enterprise</Text>
            </Pressable>
            <Pressable onPress={onOpenAuth} style={styles.linkBtn}>
              <Text style={styles.linkText}>Teacher Studio</Text>
            </Pressable>
          </View>

          {/* Col 4: Status & Contact */}
          <View style={styles.col}>
            <Text style={styles.colHead}>STATUS</Text>
            <View style={styles.statusRow}>
              {Platform.OS === 'web' ? (
                <span
                  className={health === 'ok' ? 'ca-status-pulse' : undefined}
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    display: 'inline-block',
                    backgroundColor: health === 'ok' ? '#10B981' : '#6E6D68',
                  }}
                />
              ) : (
                <View
                  style={[
                    styles.statusDotNative,
                    { backgroundColor: health === 'ok' ? '#10B981' : '#6E6D68' },
                  ]}
                />
              )}
              <Text style={styles.statusText}>
                {health === 'ok'
                  ? 'All sandboxes operational'
                  : health === 'checking'
                    ? 'Checking API health...'
                    : 'API offline · local preview'}
              </Text>
            </View>
            <Pressable onPress={() => openUrl(`mailto:${CONTACT_EMAIL}`)} style={styles.linkBtn}>
              <Text style={styles.emailText}>{CONTACT_EMAIL}</Text>
            </Pressable>
            <Text style={styles.copyText}>© 2026 CodeArena</Text>
          </View>
        </View>

        <View style={styles.matrixWrap}>
          {Platform.OS === 'web' ? (
            <div
              ref={wrapRef}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'crosshair',
                overflow: 'hidden',
              }}
            >
              <canvas ref={canvasRef} aria-label="CODEARENA" style={{ display: 'block' }} />
            </div>
          ) : (
            <Text style={styles.nativeWordmark}>CODEARENA</Text>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footerWrap: {
    position: 'relative',
    zIndex: 2,
    width: '100%',
    backgroundColor: 'transparent',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.10)',
    marginTop: 48,
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  shell: {
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  colsRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  colsStack: {
    flexDirection: 'column',
  },
  col: {
    flex: 1,
    padding: 26,
    gap: 10,
  },
  colBorderRight: {
    borderRightWidth: 1,
    borderRightColor: 'rgba(255, 255, 255, 0.08)',
  },
  tagline: {
    color: '#9A9893',
    fontSize: 13.5,
    lineHeight: 20,
    maxWidth: 220,
  },
  socialsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 4,
  },
  colHead: {
    color: '#8A8883',
    fontFamily: 'monospace',
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  linkBtn: {
    alignSelf: 'flex-start',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  linkText: {
    color: '#D6D3CE',
    fontSize: 13.5,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusDotNative: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    color: '#9A9893',
    fontFamily: 'monospace',
    fontSize: 11.5,
  },
  emailText: {
    color: '#F1F0EC',
    fontSize: 13,
    marginTop: 4,
  },
  copyText: {
    color: '#6E6D68',
    fontFamily: 'monospace',
    fontSize: 11,
    marginTop: 4,
  },
  matrixWrap: {
    width: '100%',
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nativeWordmark: {
    color: 'rgba(241, 240, 236, 0.25)',
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: 6,
  },
});

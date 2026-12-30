import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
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
import { Icon } from '../ui/Icons';
import { SectorNodeMark } from '../ui/SectorNodeMark';
import { attachCardTilt } from './cardTilt';
import { ChromeScene } from './ChromeScene';
import { DotMatrixFooter } from './DotMatrixFooter';
import { ExecutionEngineSection } from './ExecutionEngineSection';
import { LandingAuthModal, type AuthModalTab } from './LandingAuthModal';
import { TelemetrySection } from './TelemetrySection';
import { createLandingMotionState, type LandingMotionState } from './stageStore';

function asHtmlElement(node: unknown): HTMLElement | null {
  return typeof HTMLElement !== 'undefined' && node instanceof HTMLElement ? node : null;
}

function TimerGaugeSvg() {
  if (Platform.OS !== 'web') {
    return <Text style={styles.timerFallback}>45:00</Text>;
  }
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" style={{ display: 'block' }}>
      <circle cx="32" cy="32" r="26" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="4.5" />
      <circle
        cx="32"
        cy="32"
        r="26"
        fill="none"
        stroke="#F59E0B"
        strokeWidth="4.5"
        strokeDasharray="163.36"
        strokeDashoffset="42"
        strokeLinecap="round"
        transform="rotate(-90 32 32)"
      />
      <text
        x="32"
        y="36"
        textAnchor="middle"
        fill="#F4F4F6"
        fontSize="12"
        fontWeight="700"
        fontFamily="monospace"
      >
        45:00
      </text>
    </svg>
  );
}

function CandidateSparkline({ points, color }: { points: string; color: string }) {
  if (Platform.OS !== 'web') return null;
  return (
    <svg width="56" height="20" viewBox="0 0 56 20" style={{ display: 'block' }}>
      <polyline points={points} fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function LandingShowcase() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const accessToken = useAuthStore((s) => s.accessToken);

  const isWide = width >= 920;
  const isTablet = width >= 640;

  const scrollRef = useRef<ScrollView>(null);
  const motionRef = useRef<LandingMotionState>(createLandingMotionState(1));
  const gsapRef = useRef<typeof import('gsap').default | null>(null);
  const heroOverlayRef = useRef<View>(null);
  const ideFrameRef = useRef<View>(null);
  const practiceCard1Ref = useRef<View>(null);
  const practiceCard2Ref = useRef<View>(null);
  const hiringCard1Ref = useRef<View>(null);
  const hiringCard2Ref = useRef<View>(null);
  const hiringCard3Ref = useRef<View>(null);
  const finalRevealRef = useRef<View>(null);
  const [sectionY, setSectionY] = useState<Record<string, number>>({});
  const [authModalTab, setAuthModalTab] = useState<AuthModalTab | null>(null);
  const [navHidden, setNavHidden] = useState(false);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    if (gsapRef.current) {
      gsapRef.current.to(motionRef.current, {
        modalDepth: authModalTab ? 1 : 0,
        duration: 0.32,
        ease: 'power2.out',
      });
    } else {
      motionRef.current.modalDepth = authModalTab ? 1 : 0;
    }
  }, [authModalTab]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    let ctx: { revert: () => void } | null = null;
    let detachTilt: (() => void) | null = null;
    let cancelled = false;

    const tiltElements = [
      practiceCard1Ref.current,
      practiceCard2Ref.current,
      hiringCard1Ref.current,
      hiringCard2Ref.current,
      hiringCard3Ref.current,
    ]
      .map(asHtmlElement)
      .filter((el): el is HTMLElement => el !== null);
    detachTilt = attachCardTilt(tiltElements);

    void (async () => {
      try {
        const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([
          import('gsap'),
          import('gsap/ScrollTrigger'),
        ]);
        if (cancelled) return;
        gsapRef.current = gsap;
        gsap.registerPlugin(ScrollTrigger);

        const rawScroller = (scrollRef.current as unknown as { getScrollableNode?: () => unknown } | null)
          ?.getScrollableNode?.();
        const scroller = asHtmlElement(rawScroller);
        if (!scroller) return;

        const m = motionRef.current;
        const scrollContentEl = scroller.firstElementChild as HTMLElement | null;

        ctx = gsap.context(() => {
          // Single coordinated ScrollTrigger timeline driving Hero -> IDE -> Telemetry -> Hiring
          if (scrollContentEl) {
            const stageTl = gsap.timeline({
              scrollTrigger: {
                trigger: scrollContentEl,
                scroller,
                start: 'top top',
                end: 'bottom bottom',
                scrub: 0.65,
              },
            });

            stageTl
              .to(m, {
                cameraZOffset: -0.9,
                fovDelta: -1.6,
                groupOffsetX: 2.9,
                groupOffsetY: -1.15,
                groupOffsetZ: -1.9,
                groupScale: 0.78,
                stageOpacity: 0.22,
                ideMix: 1,
                telemetryMix: 0,
                hiringMix: 0,
                duration: 0.3,
                ease: 'none',
              })
              .to(m, {
                cameraZOffset: -0.35,
                fovDelta: 1.4,
                groupOffsetX: 2.0,
                groupOffsetY: 0.45,
                groupOffsetZ: -2.35,
                groupScale: 0.82,
                stageOpacity: 0.34,
                ideMix: 0,
                telemetryMix: 1,
                hiringMix: 0,
                duration: 0.35,
                ease: 'none',
              })
              .to(m, {
                cameraZOffset: 0.65,
                fovDelta: 2.2,
                groupOffsetX: 0,
                groupOffsetY: 0.3,
                groupOffsetZ: -3.4,
                groupScale: 0.78,
                stageOpacity: 0.22,
                ideMix: 0,
                telemetryMix: 0.16,
                hiringMix: 1,
                duration: 0.35,
                ease: 'none',
              });
          }

          const heroEl = asHtmlElement(heroOverlayRef.current);
          if (heroEl) {
            gsap.from(Array.from(heroEl.children), {
              y: 18,
              opacity: 0,
              duration: 0.7,
              stagger: 0.08,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
            });
          }

          const animateBlock = (node: unknown, delay = 0) => {
            const el = asHtmlElement(node);
            if (!el) return;
            gsap.from(el, {
              y: 24,
              opacity: 0,
              duration: 0.65,
              delay,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: el,
                scroller,
                start: 'top 90%',
                once: true,
              },
            });
          };

          animateBlock(ideFrameRef.current);

          const pEls = [practiceCard1Ref.current, practiceCard2Ref.current]
            .map(asHtmlElement)
            .filter((el): el is HTMLElement => el !== null);
          if (pEls.length > 0) {
            gsap.from(pEls, {
              y: 26,
              opacity: 0,
              duration: 0.65,
              stagger: 0.14,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: pEls[0],
                scroller,
                start: 'top 88%',
                once: true,
              },
            });
          }

          const hEls = [hiringCard1Ref.current, hiringCard2Ref.current, hiringCard3Ref.current]
            .map(asHtmlElement)
            .filter((el): el is HTMLElement => el !== null);
          if (hEls.length > 0) {
            gsap.from(hEls, {
              y: 28,
              opacity: 0,
              duration: 0.68,
              stagger: 0.14,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: hEls[0],
                scroller,
                start: 'top 88%',
                once: true,
              },
            });
          }

          animateBlock(finalRevealRef.current);
        });

        window.requestAnimationFrame(() => ScrollTrigger.refresh());
      } catch {
        // Silently preserve static layout if GSAP fails
      }
    })();

    return () => {
      cancelled = true;
      detachTilt?.();
      ctx?.revert();
    };
  }, []);

  const scrollTo = (key: string) => {
    const y = sectionY[key];
    if (typeof y === 'number') {
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 64), animated: true });
    }
  };

  const primaryAction = () => {
    if (accessToken) {
      router.push('/(tabs)/problems' as never);
      return;
    }
    setAuthModalTab('register');
  };

  const signInAction = () => {
    if (accessToken) {
      router.push('/(tabs)' as never);
      return;
    }
    setAuthModalTab('login');
  };

  const secondaryAction = () => {
    if (accessToken) {
      router.push('/(tabs)/contests' as never);
      return;
    }
    scrollTo('enterprise');
  };

  return (
    <View style={styles.pageRoot}>
      <ChromeScene variant="showcase" motionRef={motionRef} fixedBackdrop />

      {/* Floating Left-Aligned Brand + Compact Frosted Pill Navigation (auto-hides on scroll down / footer) */}
      <View style={[styles.navbar, navHidden && styles.navbarHidden]}>
        <View style={[styles.navInner, !isTablet && styles.navInnerMobile]}>
          <Pressable
            onPress={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
            style={styles.brandGroup}
          >
            <SectorNodeMark size={24} />
            <Text style={styles.brandText}>CodeArena</Text>
          </Pressable>

          <View style={[styles.navPill, !isTablet && styles.navPillMobile]}>
            {isTablet ? (
              <>
                <View style={styles.navLinks}>
                  <Pressable onPress={() => scrollTo('ide')} style={styles.navLinkBtn}>
                    <Text style={styles.navLinkText}>IDE</Text>
                  </Pressable>
                  <Pressable onPress={() => scrollTo('practice')} style={styles.navLinkBtn}>
                    <Text style={styles.navLinkText}>Analytics</Text>
                  </Pressable>
                  <Pressable onPress={() => scrollTo('enterprise')} style={styles.navLinkBtn}>
                    <Text style={styles.navLinkText}>Enterprise</Text>
                  </Pressable>
                </View>
                <View style={styles.navPillDivider} />
              </>
            ) : null}

            <Pressable onPress={signInAction} style={styles.navGhostBtn}>
              <Text style={styles.navGhostText}>{accessToken ? 'Dashboard' : 'Sign In'}</Text>
            </Pressable>
            <Pressable onPress={primaryAction} style={styles.navEmeraldBtn}>
              <Text style={styles.navEmeraldText}>{accessToken ? 'Solve Now' : 'Start Coding'}</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={(e) => {
          const y = e.nativeEvent.contentOffset.y;
          const maxScroll = Math.max(
            e.nativeEvent.contentSize.height - e.nativeEvent.layoutMeasurement.height,
            1,
          );
          motionRef.current.scrollProgress = Math.max(0, Math.min(1, y / maxScroll));

          const prevY = lastScrollYRef.current;
          lastScrollYRef.current = y;
          const nearBottom = y >= maxScroll - 260;
          if (y <= 100) {
            setNavHidden(false);
          } else if (nearBottom || y - prevY > 6) {
            setNavHidden(true);
          } else if (prevY - y > 6) {
            setNavHidden(false);
          }
        }}
      >
        {/* SECTION 1: SPLIT-COLUMN ABOVE-THE-FOLD HERO */}
        <View style={[styles.heroStage, isWide && styles.heroStageWide]}>
          <View pointerEvents="none" style={[styles.heroScrim, isWide && styles.heroScrimWide]} />

          <View style={[styles.heroSplitGrid, isWide && styles.heroSplitGridWide]}>
            <View
              ref={heroOverlayRef}
              style={[styles.heroOverlay, isWide && styles.heroOverlayWide]}
            >
              <View style={styles.heroEyebrow}>
                <View style={styles.eyebrowSquare} />
                <Text style={styles.heroEyebrowText}>01 — SANDBOX · CONTESTS · HIRING</Text>
              </View>

              <Text style={[styles.heroTitle, isWide && styles.heroTitleWide]}>
                {'Built to benchmark\nreal engineers.'}
              </Text>

              <Text style={[styles.heroSubtitle, isWide && styles.heroSubtitleWide]}>
                Run code across 8 isolated languages, climb rated ELO brackets, run classrooms, and
                ship proctored technical exams.
              </Text>

              <View style={[styles.heroBtnRow, isWide && styles.heroBtnRowWide]}>
                <Pressable onPress={primaryAction} style={styles.heroEmeraldCta}>
                  <Text style={styles.heroEmeraldCtaText}>
                    {accessToken ? 'Open Problem Library' : 'Start Coding'}
                  </Text>
                </Pressable>

                <Pressable onPress={secondaryAction} style={styles.heroChromeCta}>
                  <Text style={styles.heroChromeCtaText}>View Contests</Text>
                  <Icon name="arrowRight" size={14} color="#E04F33" />
                </Pressable>
              </View>
            </View>

            {isWide ? <View pointerEvents="none" style={styles.heroRightBleedSpacer} /> : null}
          </View>

          <View style={styles.heroStripWrap}>
            {[
              '01 PRACTICE',
              '02 CONTESTS',
              '03 DUELS',
              '04 CLASSROOMS',
              '05 ASSESSMENTS',
              '06 PORTFOLIO',
            ].map((label) => (
              <Text key={label} style={styles.heroStripText}>
                {label}
              </Text>
            ))}
          </View>
        </View>

        {/* SECTION 2: ANIMATED EXECUTION ENGINE (A: BFS Tracer + B: Runtime Race + C: 3D Depth) */}
        <ExecutionEngineSection
          isWide={isWide}
          onLayoutY={(y) => setSectionY((prev) => ({ ...prev, ide: y }))}
          frameRef={ideFrameRef}
        />

        {/* SECTION 3: ANIMATED PRACTICE & TELEMETRY (A: Loop + B: Scrubber/Timer + C: Radar) */}
        <TelemetrySection
          isTablet={isTablet}
          onLayoutY={(y) => setSectionY((prev) => ({ ...prev, practice: y }))}
          card1Ref={practiceCard1Ref}
          card2Ref={practiceCard2Ref}
        />

        {/* SECTION 4: RECRUITMENT, CONTESTS & CLASSROOMS */}
        <View
          onLayout={(e) => {
            const y = e.nativeEvent.layout.y;
            setSectionY((prev) => ({ ...prev, enterprise: y }));
          }}
          style={styles.sectionWrap}
        >
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionEyebrow}>04 — COMPETITION & HIRING</Text>
            <Text style={styles.sectionTitle}>From live duels to enterprise assessments</Text>
          </View>

          <View style={[styles.threeColGrid, !isWide && styles.bentoStack]}>
            {/* Column 1: 1v1 Duels & Classrooms */}
            <View
              ref={hiringCard1Ref}
              style={[styles.bentoCard, styles.cardDuelSurface, isWide && styles.colFlex]}
            >
              {Platform.OS === 'web' ? <View pointerEvents="none" style={styles.specularTop} /> : null}
              <View style={styles.bentoTopRow}>
                <Text style={styles.bentoLabel}>1V1 DUELS & CLASSROOMS</Text>
                <Icon name="swords" size={14} color="#A5A5A5" />
              </View>
              <View style={styles.duelNodes}>
                <View style={styles.duelPlayerBox}>
                  <View style={styles.duelAvatar}>
                    <Text style={styles.duelAvatarTxt}>AK</Text>
                  </View>
                  <Text style={styles.duelScore}>1842</Text>
                </View>
                <View style={styles.duelCenter}>
                  <Text style={styles.duelVs}>VS</Text>
                </View>
                <View style={styles.duelPlayerBox}>
                  <View style={[styles.duelAvatar, styles.duelAvatarRight]}>
                    <Text style={styles.duelAvatarTxt}>SR</Text>
                  </View>
                  <Text style={styles.duelScore}>1819</Text>
                </View>
              </View>
              <Text style={styles.bentoCardTitle}>Real-time head-to-head rooms</Text>
              <Text style={styles.bentoMuted}>
                Host university cohorts, gradebook CSV exports, and timed problem races.
              </Text>
            </View>

            {/* Column 2: Proctored Assessments & Live Interviews */}
            <View
              ref={hiringCard2Ref}
              style={[styles.bentoCard, styles.cardProctoredSurface, isWide && styles.colFlex]}
            >
              {Platform.OS === 'web' ? <View pointerEvents="none" style={styles.specularTop} /> : null}
              <View style={styles.bentoTopRow}>
                <Text style={styles.bentoLabel}>PROCTORED ASSESSMENTS</Text>
                <View style={styles.guardPill}>
                  <Text style={styles.guardPillText}>examGuard</Text>
                </View>
              </View>
              <View style={styles.timerRow}>
                <TimerGaugeSvg />
                <View style={{ flex: 1, gap: 6 }}>
                  <View style={styles.waveRow}>
                    {[10, 22, 14, 26, 18, 28, 12, 20, 24, 15, 22, 12].map((h, i) => (
                      <View
                        key={i}
                        style={[
                          styles.waveBar,
                          {
                            height: h,
                            backgroundColor: i % 3 === 0 ? '#D4D4D8' : '#3F3F46',
                          },
                        ]}
                      />
                    ))}
                  </View>
                  <Text style={styles.bentoMuted}>
                    Server-enforced timers, keystroke playback & live interviews.
                  </Text>
                </View>
              </View>
              <Text style={styles.bentoCardTitle}>Verified technical integrity</Text>
              <Text style={styles.bentoMuted}>
                Unique candidate invite tokens, MCQ + coding rubrics, and collaborative rooms.
              </Text>
            </View>

            {/* Column 3: Candidate Profiles & Evaluation Matrix */}
            <View
              ref={hiringCard3Ref}
              style={[styles.bentoCard, styles.cardMatrixSurface, isWide && styles.colFlex]}
            >
              {Platform.OS === 'web' ? <View pointerEvents="none" style={styles.specularTop} /> : null}
              <View style={styles.bentoTopRow}>
                <Text style={styles.bentoLabel}>CANDIDATE MATRIX</Text>
                <Icon name="award" size={14} color="#8A8883" />
              </View>
              <View style={styles.rankList}>
                {[
                  { rank: '01', name: 'A. Sharma', score: '98%', pts: '2,28 18,22 28,14 48,6', col: '#34D399' },
                  { rank: '02', name: 'R. Nair', score: '94%', pts: '2,16 18,14 32,12 48,8', col: '#7DD3FC' },
                  { rank: '03', name: 'K. Patel', score: '91%', pts: '2,18 18,15 32,10 48,9', col: '#F59E0B' },
                ].map((c) => (
                  <View key={c.rank} style={styles.rankRow}>
                    <Text style={styles.rankIdx}>{c.rank}</Text>
                    <Text style={styles.rankName}>{c.name}</Text>
                    <CandidateSparkline points={c.pts} color={c.col} />
                    <Text style={[styles.rankScore, { color: c.col }]}>{c.score}</Text>
                  </View>
                ))}
              </View>
              <Text style={styles.bentoMuted}>
                Shareable public engineering portfolios & organization skill heatmaps.
              </Text>
            </View>
          </View>
        </View>

        {/* SECTION 5: FINAL BRAND REVEAL & CTA */}
        <View ref={finalRevealRef} style={styles.finalReveal}>
          <View style={styles.finalGlowLine} />
          <SectorNodeMark size={40} />
          <Text style={styles.sectionEyebrow}>05 — GET STARTED</Text>
          <Text style={[styles.finalTitle, isWide && styles.finalTitleWide]}>
            Ready when you are.
          </Text>
          <Text style={styles.finalSubtitle}>
            Create a student, teacher, or recruiter account in under a minute.
          </Text>
          <View style={styles.heroBtnRow}>
            <Pressable onPress={primaryAction} style={styles.heroEmeraldCta}>
              <Text style={styles.heroEmeraldCtaText}>
                {accessToken ? 'Go to Problems' : 'Create Free Account'}
              </Text>
            </Pressable>
            <Pressable onPress={signInAction} style={styles.heroChromeCta}>
              <Text style={styles.heroChromeCtaText}>
                {accessToken ? 'Dashboard' : 'Sign In'}
              </Text>
            </Pressable>
          </View>
        </View>

        <DotMatrixFooter
          isWide={isWide}
          onScrollTo={(section) => scrollTo(section)}
          onOpenAuth={primaryAction}
        />
      </ScrollView>

      <LandingAuthModal
        visible={authModalTab !== null}
        activeTab={authModalTab ?? 'login'}
        onTabChange={setAuthModalTab}
        onClose={() => setAuthModalTab(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  pageRoot: {
    flex: 1,
    backgroundColor: '#0F0F11',
  },
  navbar: {
    paddingTop: 18,
    paddingHorizontal: spacing.lg,
    zIndex: 20,
    backgroundColor: 'transparent',
    ...(Platform.OS === 'web'
      ? ({
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          pointerEvents: 'none',
          opacity: 1,
          transform: 'translateY(0px)',
          transition: 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease',
        } as object)
      : {}),
  },
  navbarHidden: {
    ...(Platform.OS === 'web'
      ? ({
          opacity: 0,
          transform: 'translateY(-130%)',
        } as object)
      : { opacity: 0 }),
  },
  navInner: {
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 28,
  },
  navInnerMobile: {
    justifyContent: 'space-between',
    gap: 12,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer', pointerEvents: 'auto' } as object) : {}),
  },
  brandText: {
    color: '#F1F0EC',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  navPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    height: 44,
    paddingLeft: 18,
    paddingRight: 5,
    borderRadius: 10,
    backgroundColor: 'rgba(18, 18, 21, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.13)',
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(16px)',
          boxShadow: '0 10px 30px rgba(0, 0, 0, 0.42)',
          pointerEvents: 'auto',
        } as object)
      : {}),
  },
  navPillMobile: {
    gap: 8,
    height: 40,
    paddingLeft: 12,
    paddingRight: 4,
  },
  navPillDivider: {
    width: 1,
    height: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  navLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  navLinkBtn: {
    paddingVertical: 4,
    paddingHorizontal: 2,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  navLinkText: {
    color: '#A8A6A1',
    fontSize: 13,
    fontWeight: '500',
  },
  navCtas: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  navGhostBtn: {
    height: 32,
    paddingHorizontal: 6,
    justifyContent: 'center',
    alignItems: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  navGhostText: {
    color: '#D6D3CE',
    fontSize: 12.5,
    fontWeight: '500',
  },
  navEmeraldBtn: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 6,
    backgroundColor: '#F1F0EC',
    justifyContent: 'center',
    alignItems: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  navEmeraldText: {
    color: '#0F0F11',
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  scroll: {
    flex: 1,
    zIndex: 2,
    backgroundColor: 'transparent',
  },
  scrollContent: {
    paddingBottom: 0,
  },
  heroStage: {
    position: 'relative',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: 150,
    paddingBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    overflow: 'hidden',
    gap: 28,
  },
  heroStageWide: {
    minHeight: 680,
    paddingTop: 84,
    paddingBottom: 28,
    ...(Platform.OS === 'web'
      ? ({ minHeight: '100vh' } as object)
      : {}),
  },
  heroScrim: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1,
    ...(Platform.OS === 'web'
      ? ({
          backgroundImage:
            'linear-gradient(180deg, rgba(5, 5, 7, 0.06) 0%, rgba(5, 5, 7, 0.44) 68%, rgba(5, 5, 7, 0.25) 100%)',
        } as object)
      : { backgroundColor: 'rgba(6, 6, 7, 0.35)' }),
  },
  heroScrimWide: {
    ...(Platform.OS === 'web'
      ? ({
          backgroundImage:
            'linear-gradient(90deg, rgba(15, 15, 17, 0.88) 0%, rgba(15, 15, 17, 0.45) 42%, rgba(15, 15, 17, 0) 70%)',
        } as object)
      : {}),
  },
  heroSplitGrid: {
    position: 'relative',
    zIndex: 2,
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
    flexDirection: 'column',
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  heroSplitGridWide: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 24,
  },
  heroOverlay: {
    maxWidth: 580,
    alignItems: 'center',
    gap: 18,
  },
  heroOverlayWide: {
    flex: 1,
    alignItems: 'flex-start',
    paddingVertical: 20,
  },
  heroRightBleedSpacer: {
    flex: 1,
    minHeight: 340,
  },
  heroEyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  eyebrowSquare: {
    width: 7,
    height: 7,
    borderRadius: 1,
    backgroundColor: '#E04F33',
  },
  heroEyebrowText: {
    color: '#8A8883',
    fontSize: 11,
    fontFamily: 'monospace',
    fontWeight: '500',
    letterSpacing: 1.5,
  },
  heroTitle: {
    color: '#F1F0EC',
    fontSize: 38,
    fontWeight: '700',
    lineHeight: 42,
    textAlign: 'center',
    letterSpacing: -1.4,
  },
  headingHighlight: {
    color: '#F1F0EC',
  },
  heroTitleWide: {
    fontSize: 58,
    lineHeight: 62,
    letterSpacing: -2.2,
    textAlign: 'left',
  },
  heroSubtitle: {
    color: '#9A9893',
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
    maxWidth: 460,
  },
  heroSubtitleWide: {
    fontSize: 16,
    lineHeight: 25,
    textAlign: 'left',
  },
  heroBtnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
    marginTop: 8,
  },
  heroBtnRowWide: {
    justifyContent: 'flex-start',
  },
  heroStripWrap: {
    position: 'relative',
    zIndex: 2,
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  heroStripText: {
    color: '#8A8883',
    fontFamily: 'monospace',
    fontSize: 11.5,
    fontWeight: '500',
    letterSpacing: 1.1,
  },
  heroEmeraldCta: {
    height: 44,
    paddingHorizontal: 22,
    borderRadius: 3,
    backgroundColor: '#F1F0EC',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    ...(Platform.OS === 'web'
      ? ({
          cursor: 'pointer',
        } as object)
      : {}),
  },
  heroEmeraldCtaText: {
    color: '#0F0F11',
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  heroChromeCta: {
    height: 44,
    paddingHorizontal: 22,
    borderRadius: 3,
    backgroundColor: 'rgba(15, 15, 17, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  heroChromeCtaText: {
    color: '#F1F0EC',
    fontSize: 13.5,
    fontWeight: '600',
  },
  sectionWrap: {
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: 64,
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
  ideFrame: {
    position: 'relative',
    backgroundColor: 'rgba(15, 15, 19, 0.88)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderTopColor: 'rgba(255, 255, 255, 0.24)',
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(14px)',
          boxShadow: '0 22px 55px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
        } as object)
      : {}),
  },
  ideTopBar: {
    minHeight: 46,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#0D0D10',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  ideTopLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ideTopTab: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  ideTopTabActive: {
    backgroundColor: '#1E1E24',
    borderWidth: 1,
    borderColor: colors.borderBright,
  },
  ideTopTabText: {
    color: '#A5A5A5',
    fontSize: 12,
    fontWeight: '600',
  },
  ideTopTabTextActive: {
    color: '#F5F5F0',
  },
  ideDifficultyBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  ideDifficultyText: {
    color: '#FCD34D',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  ideSplit: {
    flexDirection: 'row',
  },
  ideSplitStack: {
    flexDirection: 'column',
  },
  ideLeftPane: {
    flex: 1,
    padding: 18,
    gap: 12,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  ideProblemTitle: {
    color: '#F5F5F0',
    fontSize: 16,
    fontWeight: '700',
  },
  ideProblemCopy: {
    color: '#999A9D',
    fontSize: 13,
    lineHeight: 20,
  },
  graphCard: {
    backgroundColor: '#0A0A0D',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 6,
  },
  graphCaption: {
    color: '#34D399',
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  nativeGraphBox: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  nativeGraphText: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  ideCaseCard: {
    backgroundColor: '#0A0A0D',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    gap: 4,
  },
  ideCaseLabel: {
    color: '#A5A5A5',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  ideMono: {
    color: '#E4E4E7',
    fontFamily: 'monospace',
    fontSize: 12,
  },
  ideRightPane: {
    flex: 1.25,
    padding: 18,
    gap: 12,
    backgroundColor: '#09090C',
  },
  ideLangRow: {
    gap: 6,
  },
  ideLangPill: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    backgroundColor: '#16161B',
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  ideLangPillActive: {
    backgroundColor: '#F4F4F6',
    borderColor: '#F4F4F6',
  },
  ideLangText: {
    color: '#A5A5A5',
    fontSize: 12,
    fontWeight: '600',
  },
  ideLangTextActive: {
    color: '#09090B',
    fontWeight: '700',
  },
  codeSurface: {
    backgroundColor: '#060608',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 5,
    minHeight: 224,
  },
  codeLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  lineNum: {
    width: 18,
    color: '#52525B',
    fontFamily: 'monospace',
    fontSize: 12,
    textAlign: 'right',
  },
  codeTextRow: {
    flex: 1,
    fontFamily: 'monospace',
    fontSize: 12.5,
    lineHeight: 19,
  },
  codeToken: {
    fontFamily: 'monospace',
    fontSize: 12.5,
  },
  verdictBanner: {
    backgroundColor: 'rgba(6, 78, 59, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.42)',
    borderRadius: radius.md,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  verdictLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  verdictCheckWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  verdictTitle: {
    color: '#ECFDF5',
    fontSize: 13,
    fontWeight: '700',
  },
  verdictMeta: {
    color: '#6EE7B7',
    fontSize: 11.5,
  },
  ideActionBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ideRunBtn: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: radius.sm,
    backgroundColor: '#1B1B20',
    borderWidth: 1,
    borderColor: colors.borderBright,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  ideRunText: {
    color: '#D6D3CE',
    fontSize: 12,
    fontWeight: '600',
  },
  ideSubmitBtn: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 3,
    backgroundColor: '#F1F0EC',
    justifyContent: 'center',
    alignItems: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  ideSubmitText: {
    color: '#0F0F11',
    fontSize: 12,
    fontWeight: '700',
  },
  bentoGrid: {
    flexDirection: 'row',
    gap: 14,
  },
  threeColGrid: {
    flexDirection: 'row',
    gap: 14,
  },
  bentoStack: {
    flexDirection: 'column',
  },
  bentoHalf: {
    flex: 1,
  },
  colFlex: {
    flex: 1,
  },
  bentoCard: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: 'rgba(19, 19, 22, 0.94)',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    padding: 18,
    gap: 12,
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(12px)',
          boxShadow: '0 14px 36px rgba(0, 0, 0, 0.48)',
        } as object)
      : {}),
  },
  cardDuelSurface: {
    backgroundColor: 'rgba(19, 19, 22, 0.94)',
    borderColor: 'rgba(255, 255, 255, 0.09)',
  },
  cardProctoredSurface: {
    backgroundColor: 'rgba(19, 19, 22, 0.94)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  cardMatrixSurface: {
    backgroundColor: 'rgba(19, 19, 22, 0.94)',
    borderColor: 'rgba(255, 255, 255, 0.09)',
  },
  specularTop: {
    position: 'absolute',
    top: 0,
    left: 18,
    right: 18,
    height: 1,
    zIndex: 3,
    ...(Platform.OS === 'web'
      ? ({
          backgroundImage:
            'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.46) 50%, rgba(255,255,255,0) 100%)',
        } as object)
      : {}),
  },
  specularTopAmber: {
    position: 'absolute',
    top: 0,
    left: 18,
    right: 18,
    height: 1,
    zIndex: 3,
    ...(Platform.OS === 'web'
      ? ({
          backgroundImage:
            'linear-gradient(90deg, rgba(245,158,11,0) 0%, rgba(252,211,77,0.65) 50%, rgba(245,158,11,0) 100%)',
        } as object)
      : {}),
  },
  specularTopEmerald: {
    position: 'absolute',
    top: 0,
    left: 18,
    right: 18,
    height: 1,
    zIndex: 3,
    ...(Platform.OS === 'web'
      ? ({
          backgroundImage:
            'linear-gradient(90deg, rgba(16,185,129,0) 0%, rgba(52,211,153,0.60) 50%, rgba(16,185,129,0) 100%)',
        } as object)
      : {}),
  },
  bentoTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  bentoLabel: {
    color: '#A5A5A5',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  bentoCardTitle: {
    color: '#F5F5F0',
    fontSize: 16,
    fontWeight: '700',
  },
  bentoMuted: {
    color: '#999A9D',
    fontSize: 13,
    lineHeight: 19,
  },
  mutedMeta: {
    color: '#A5A5A5',
    fontSize: 12,
  },
  xpPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.full,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  xpPillText: {
    color: '#FCD34D',
    fontSize: 11,
    fontWeight: '700',
  },
  diffGroup: {
    gap: 8,
    marginTop: 4,
  },
  diffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  diffLeft: {
    width: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  diffDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  diffName: {
    color: '#999A9D',
    fontSize: 12,
    fontWeight: '500',
  },
  diffTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#1E1E24',
    overflow: 'hidden',
  },
  diffFill: {
    height: '100%',
    borderRadius: 3,
  },
  diffVal: {
    width: 26,
    textAlign: 'right',
    color: '#F5F5F0',
    fontSize: 12,
    fontWeight: '600',
  },
  eloBadge: {
    color: '#C6B69A',
    fontSize: 12,
    fontWeight: '700',
  },
  heatWrap: {
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  heatGrid: {
    gap: 4,
  },
  heatRow: {
    flexDirection: 'row',
    gap: 4,
  },
  heatCell: {
    flex: 1,
    aspectRatio: 1,
    maxHeight: 14,
    borderRadius: 3,
  },
  duelNodes: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: '#0A0A0E',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  duelPlayerBox: {
    alignItems: 'center',
    gap: 4,
  },
  duelAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#1F1F26',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  duelAvatarRight: {
    borderColor: 'rgba(56,189,248,0.45)',
  },
  duelAvatarTxt: {
    color: '#F5F5F0',
    fontSize: 11,
    fontWeight: '700',
  },
  duelScore: {
    color: '#A5A5A5',
    fontSize: 11,
    fontFamily: 'monospace',
  },
  duelCenter: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: '#18181D',
    borderWidth: 1,
    borderColor: colors.borderBright,
  },
  duelVs: {
    color: '#C6B69A',
    fontSize: 11,
    fontWeight: '800',
  },
  guardPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  guardPillText: {
    color: '#34D399',
    fontSize: 10.5,
    fontWeight: '700',
  },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    backgroundColor: '#0A0A0E',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  timerFallback: {
    color: '#F59E0B',
    fontSize: 16,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 28,
  },
  waveBar: {
    width: 4,
    borderRadius: 2,
  },
  rankList: {
    gap: 6,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 7,
    paddingHorizontal: 10,
    backgroundColor: '#0A0A0E',
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rankIdx: {
    color: '#A5A5A5',
    fontFamily: 'monospace',
    fontSize: 11,
    width: 18,
  },
  rankName: {
    color: '#F5F5F0',
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },
  rankScore: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  finalReveal: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    marginTop: 72,
    paddingHorizontal: spacing.lg,
    paddingTop: 108,
    paddingBottom: 68,
    alignItems: 'center',
    gap: 16,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    position: 'relative',
  },
  finalGlowLine: {
    position: 'absolute',
    top: -1,
    width: 48,
    height: 2,
    backgroundColor: '#E04F33',
  },
  finalTitle: {
    color: '#F1F0EC',
    fontSize: 30,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: -0.9,
  },
  finalTitleWide: {
    fontSize: 42,
    letterSpacing: -1.4,
  },
  finalSubtitle: {
    color: '#9A9893',
    fontSize: 15,
    textAlign: 'center',
  },
});

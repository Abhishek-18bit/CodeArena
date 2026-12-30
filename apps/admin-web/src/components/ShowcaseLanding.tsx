'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ChromeShowcaseCanvas } from './ChromeShowcaseCanvas';
import { attachCardTilt } from './landing/cardTilt';
import { DotMatrixFooter } from './landing/DotMatrixFooter';
import { ExecutionEngineSection } from './landing/ExecutionEngineSection';
import { TelemetrySection } from './landing/TelemetrySection';
import { createLandingMotionState, type LandingMotionState } from './landing/stageStore';

interface ShowcaseLandingProps {
  email: string;
  password: string;
  error: string | null;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSubmit: (e: FormEvent) => void;
}

export function ShowcaseLanding({
  email,
  password,
  error,
  onEmailChange,
  onPasswordChange,
  onSubmit,
}: ShowcaseLandingProps) {
  const [showPass, setShowPass] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [navHidden, setNavHidden] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const motionRef = useRef<LandingMotionState>(createLandingMotionState(1));
  const gsapRef = useRef<typeof import('gsap').default | null>(null);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    if (gsapRef.current) {
      gsapRef.current.to(motionRef.current, {
        modalDepth: authModalOpen ? 1 : 0,
        duration: 0.32,
        ease: 'power2.out',
      });
    } else {
      motionRef.current.modalDepth = authModalOpen ? 1 : 0;
    }
  }, [authModalOpen]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const onScroll = () => {
      const y = window.scrollY;
      const maxScroll = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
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
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAuthModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let ctx: { revert: () => void } | null = null;
    let detachTilt: (() => void) | null = null;
    let cancelled = false;

    if (!reducedMotion && rootRef.current) {
      const tiltEls = Array.from(
        rootRef.current.querySelectorAll<HTMLElement>('[data-tilt-card]'),
      );
      detachTilt = attachCardTilt(tiltEls);

      void (async () => {
        try {
          const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([
            import('gsap'),
            import('gsap/ScrollTrigger'),
          ]);
          if (cancelled || !rootRef.current) return;
          gsapRef.current = gsap;
          gsap.registerPlugin(ScrollTrigger);

          const m = motionRef.current;

          ctx = gsap.context(() => {
            // Single coordinated ScrollTrigger choreography across Hero -> IDE -> Telemetry -> Hiring
            const stageTl = gsap.timeline({
              scrollTrigger: {
                trigger: rootRef.current,
                start: 'top top',
                end: 'bottom bottom',
                scrub: 0.65,
              },
            });

            // Phase 1: Hero -> IDE (settle turbine lower & dimmer so heading stays unobstructed)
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
              // Phase 2: IDE -> Telemetry (particle field drift + fog depth-of-field separation)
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
              // Phase 3: Telemetry -> Hiring (settle into calm lower-contrast architectural framing)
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

            gsap.from('.hero-stagger', {
              y: 18,
              opacity: 0,
              duration: 0.7,
              stagger: 0.08,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
            });

            gsap.from('.gsap-ide', {
              y: 26,
              opacity: 0,
              duration: 0.7,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: { trigger: '.gsap-ide', start: 'top 88%', once: true },
            });

            gsap.from('.gsap-practice-card', {
              y: 26,
              opacity: 0,
              duration: 0.65,
              stagger: 0.14,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: { trigger: '.bento-two', start: 'top 88%', once: true },
            });

            gsap.from('.gsap-hiring-card', {
              y: 28,
              opacity: 0,
              duration: 0.68,
              stagger: 0.14,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: { trigger: '.bento-three', start: 'top 88%', once: true },
            });
          }, rootRef);
        } catch {
          // Graceful static fallback
        }
      })();
    }

    return () => {
      cancelled = true;
      detachTilt?.();
      ctx?.revert();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <div ref={rootRef} className="showcase-root">
      <ChromeShowcaseCanvas variant="showcase" motionRef={motionRef} fixedBackdrop />

      <header className={`showcase-nav ${navHidden ? 'is-hidden' : ''}`}>
        <div className="showcase-nav-inner">
          <a href="#hero" className="showcase-brand">
            <img src="/icon.svg" alt="CodeArena" width={24} height={24} />
            <span>CodeArena</span>
          </a>

          <div className="showcase-nav-pill">
            <nav className="showcase-links">
              <a href="#ide">IDE</a>
              <a href="#practice">Telemetry</a>
              <a href="#recruitment">Enterprise</a>
            </nav>
            <span className="showcase-pill-divider" aria-hidden="true" />
            <div className="showcase-nav-actions">
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="btn btn-secondary"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="btn-emerald nav-pill-cta"
              >
                Start Coding
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* 1. Split-Column Above-the-Fold Hero */}
      <section id="hero" className="hero-stage">
        <div className="hero-split-grid">
          <div className="hero-content">
            <div className="hero-pill hero-stagger">
              <span className="hero-pill-square" />
              <span>01 — SANDBOX · CONTESTS · HIRING</span>
            </div>
            <h1 className="hero-heading hero-stagger">
              Built to benchmark
              <br />
              real engineers.
            </h1>
            <p className="hero-sub hero-stagger">
              Run code across 8 isolated languages, climb rated ELO brackets, run classrooms, and
              ship proctored technical exams.
            </p>
            <div className="hero-cta-row hero-stagger">
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="btn-emerald btn-lg"
              >
                Start Coding
              </button>
              <a href="#ide" className="btn-chrome-ghost btn-lg">
                View Contests <span className="hero-arrow">→</span>
              </a>
            </div>
          </div>
          <div className="hero-bleed-spacer" aria-hidden="true" />
        </div>

        <div className="hero-strip hero-stagger">
          {[
            '01 PRACTICE',
            '02 CONTESTS',
            '03 DUELS',
            '04 CLASSROOMS',
            '05 ASSESSMENTS',
            '06 PORTFOLIO',
          ].map((label) => (
            <span key={label} className="hero-strip-item">
              {label}
            </span>
          ))}
        </div>
      </section>

      {/* 2. Animated Execution Engine (A: BFS Tracer + B: Runtime Race + C: 3D Depth) */}
      <ExecutionEngineSection />

      {/* 3. Animated Practice & Telemetry (A: Loop + B: Scrubber/Timer + C: Radar) */}
      <TelemetrySection />

      {/* 4. Recruitment, Classrooms & Competition */}
      <section id="recruitment" className="showcase-section">
        <div className="section-head">
          <span className="section-eyebrow">04 — ENTERPRISE & CLASSROOMS</span>
          <h2>Candidate evaluation, proctored assessments & live interviews</h2>
        </div>

        <div className="bento-three">
          <div data-tilt-card className="card card-specular hiring-card-duel tilt-card gsap-hiring-card">
            <span className="kpi-label">1v1 Duels & Cohorts</span>
            <h3>Verified Skill Matrix</h3>
            <p className="ide-desc">
              Evaluate topic strengths across Arrays, Graphs, DP, and System SQL with CSV export.
            </p>
          </div>
          <div data-tilt-card className="card card-specular hiring-card-proctored tilt-card gsap-hiring-card">
            <span className="kpi-label">Proctored Assessments</span>
            <h3>Server-Enforced Timers</h3>
            <p className="ide-desc">
              Protected invite tokens, `examGuard` integrity checks, and full keystroke playback.
            </p>
          </div>
          <div data-tilt-card className="card card-specular hiring-card-matrix tilt-card gsap-hiring-card">
            <span className="kpi-label">Candidate Matrix</span>
            <h3>Collaborative Code Rooms</h3>
            <p className="ide-desc">
              Multi-language real-time rooms with interviewer rubrics and instant execution.
            </p>
          </div>
        </div>
      </section>

      {/* 5. Frosted Obsidian Sign-In & Final Brand Reveal */}
      <section id="signin" className="showcase-login-stage">
        <div className="showcase-login-grid">
          <div className="final-brand-copy">
            <span className="final-index-rule" />
            <img src="/icon.svg" alt="" width={40} height={40} />
            <span className="section-eyebrow">05 — GET STARTED</span>
            <h2>Ready when you are.</h2>
            <p>Sign in to the CodeArena Enterprise & Recruiter Portal.</p>
          </div>

          <form onSubmit={onSubmit} className="login-glass-card card-specular">
            <div className="login-glass-head">
              <img src="/icon.svg" alt="CodeArena" width={36} height={36} />
              <h3>Welcome Back</h3>
              <p>Recruiter, Institution Admin & Platform Operations</p>
            </div>

            {error ? <div className="toast-error">{error}</div> : null}

            <label className="glass-field">
              <span>EMAIL</span>
              <input
                type="email"
                placeholder="Recruiter or Admin email"
                value={email}
                onChange={(e) => onEmailChange(e.target.value)}
                required
                className="input"
              />
            </label>

            <label className="glass-field">
              <span>PASSWORD</span>
              <div className="glass-pass-wrap">
                <input
                  type={showPass ? 'text' : 'password'}
                  placeholder="Password"
                  value={password}
                  onChange={(e) => onPasswordChange(e.target.value)}
                  required
                  className="input"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((p) => !p)}
                  className="glass-eye-btn"
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                >
                  {showPass ? 'Hide' : 'Show'}
                </button>
              </div>
            </label>

            <button type="submit" className="chrome-submit-btn">
              Sign In →
            </button>
          </form>
        </div>
      </section>

      <DotMatrixFooter onOpenAuth={() => setAuthModalOpen(true)} />

      {/* Smooth Frosted Sign-In Modal Overlay */}
      <div
        className={`auth-modal-backdrop ${authModalOpen ? 'open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-hidden={!authModalOpen}
        onClick={() => setAuthModalOpen(false)}
      >
        <form
          onSubmit={onSubmit}
          onClick={(e) => e.stopPropagation()}
          className="login-glass-card card-specular auth-modal-card"
        >
          <div className="auth-modal-top">
            <img src="/icon.svg" alt="CodeArena" width={32} height={32} />
            <button
              type="button"
              onClick={() => setAuthModalOpen(false)}
              className="auth-modal-close"
              aria-label="Close Sign In modal"
            >
              ×
            </button>
          </div>
          <div className="login-glass-head">
            <h3>Welcome Back</h3>
            <p>Sign in to CodeArena Enterprise & Recruiter Portal</p>
          </div>

          {error ? <div className="toast-error">{error}</div> : null}

          <label className="glass-field">
            <span>EMAIL</span>
            <input
              type="email"
              placeholder="Recruiter or Admin email"
              value={email}
              onChange={(e) => onEmailChange(e.target.value)}
              required
              className="input"
            />
          </label>

          <label className="glass-field">
            <span>PASSWORD</span>
            <div className="glass-pass-wrap">
              <input
                type={showPass ? 'text' : 'password'}
                placeholder="Password"
                value={password}
                onChange={(e) => onPasswordChange(e.target.value)}
                required
                className="input"
              />
              <button
                type="button"
                onClick={() => setShowPass((p) => !p)}
                className="glass-eye-btn"
                aria-label={showPass ? 'Hide password' : 'Show password'}
              >
                {showPass ? 'Hide' : 'Show'}
              </button>
            </div>
          </label>

          <button type="submit" className="chrome-submit-btn">
            Sign In →
          </button>
        </form>
      </div>
    </div>
  );
}

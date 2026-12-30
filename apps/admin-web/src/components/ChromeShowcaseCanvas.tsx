'use client';

import dynamic from 'next/dynamic';
import { Suspense, useEffect, useRef, useState, type MutableRefObject } from 'react';
import {
  createLandingMotionState,
  detectLowPowerOrReducedMotion,
  type LandingMotionState,
} from './landing/stageStore';

const LazyR3fStage = dynamic(() => import('./landing/ChromeR3fStage'), {
  ssr: false,
});

interface ChromeShowcaseCanvasProps {
  variant?: 'hero' | 'showcase' | 'login';
  motionRef?: MutableRefObject<LandingMotionState>;
  fixedBackdrop?: boolean;
}

export function ChromeShowcaseCanvas({
  variant = 'hero',
  motionRef,
  fixedBackdrop = false,
}: ChromeShowcaseCanvasProps) {
  const internalMotionRef = useRef<LandingMotionState>(
    createLandingMotionState(variant === 'login' ? 0.72 : 1),
  );
  const activeMotionRef = motionRef ?? internalMotionRef;
  const [allowWebgl, setAllowWebgl] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncCapability = () => {
      setAllowWebgl(!detectLowPowerOrReducedMotion());
    };
    syncCapability();

    const mqMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const mqPointer = window.matchMedia?.('(pointer: coarse)');
    mqMotion?.addEventListener?.('change', syncCapability);
    mqPointer?.addEventListener?.('change', syncCapability);
    window.addEventListener('resize', syncCapability, { passive: true });

    return () => {
      mqMotion?.removeEventListener?.('change', syncCapability);
      mqPointer?.removeEventListener?.('change', syncCapability);
      window.removeEventListener('resize', syncCapability);
    };
  }, []);

  const staticComposition = (
    <div
      className={`chrome-fallback-mark ${variant === 'login' ? 'chrome-fallback-login' : ''}`}
    >
      <div className="chrome-static-rings">
        <span className="chrome-static-ring outer" />
        <span className="chrome-static-ring inner" />
        <img src="/icon.svg" alt="" width={148} height={148} />
      </div>
    </div>
  );

  return (
    <div
      className={`chrome-stage ${fixedBackdrop ? 'chrome-stage-fixed' : ''}`}
      aria-hidden="true"
    >
      <div className={`chrome-ambient ${variant === 'login' ? 'chrome-ambient-login' : ''}`} />
      {variant !== 'login' ? <div className="chrome-grid" /> : null}
      {allowWebgl ? (
        <div className={`chrome-canvas ${variant === 'login' ? 'chrome-canvas-login' : ''}`}>
          <Suspense fallback={staticComposition}>
            <LazyR3fStage variant={variant} motionRef={activeMotionRef} />
          </Suspense>
        </div>
      ) : (
        staticComposition
      )}
    </div>
  );
}

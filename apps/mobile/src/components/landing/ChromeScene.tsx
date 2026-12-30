import { lazy, Suspense, useEffect, useId, useRef, useState, type MutableRefObject } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SectorNodeMark } from '../ui/SectorNodeMark';
import {
  createLandingMotionState,
  detectLowPowerOrReducedMotion,
  type LandingMotionState,
} from './stageStore';

const LazyR3fStage =
  Platform.OS === 'web' ? lazy(() => import('./ChromeR3fStage')) : null;

interface ChromeSceneProps {
  variant?: 'hero' | 'showcase' | 'login';
  motionRef?: MutableRefObject<LandingMotionState>;
  fixedBackdrop?: boolean;
}

/**
 * Single persistent, lazy-loaded R3F WebGL stage.
 * Automatically degrades to a crisp static obsidian/silver composition
 * on native targets, prefers-reduced-motion, or coarse/low-power viewports.
 */
export function ChromeScene({
  variant = 'hero',
  motionRef,
  fixedBackdrop = false,
}: ChromeSceneProps) {
  const internalMotionRef = useRef<LandingMotionState>(
    createLandingMotionState(variant === 'login' ? 0.72 : 1),
  );
  const activeMotionRef = motionRef ?? internalMotionRef;
  const [allowWebgl, setAllowWebgl] = useState(false);
  const rawId = useId();
  const uid = `cs${rawId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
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

  if (Platform.OS !== 'web') {
    return (
      <View pointerEvents="none" style={styles.nativeFallback}>
        <SectorNodeMark size={variant === 'login' ? 68 : 96} />
      </View>
    );
  }

  const staticComposition = (
    <div
      id={uid}
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: variant === 'login' ? 'center' : 'flex-start',
        justifyContent: 'center',
        paddingTop: variant === 'login' ? 0 : 112,
        opacity: variant === 'login' ? 0.34 : 0.88,
      }}
    >
      <div
        style={{
          position: 'relative',
          width: 260,
          height: 260,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 14,
            borderRadius: '50%',
            border: '1px solid rgba(244,244,246,0.14)',
            boxShadow: 'inset 0 0 40px rgba(244,244,246,0.06)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 42,
            borderRadius: '50%',
            border: '1px solid rgba(212,212,216,0.22)',
          }}
        />
        <SectorNodeMark size={variant === 'login' ? 132 : 148} />
      </div>
    </div>
  );

  return (
    <div
      aria-hidden="true"
      style={{
        position: fixedBackdrop ? 'fixed' : 'absolute',
        inset: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
        zIndex: 0,
        backgroundColor: fixedBackdrop ? '#0F0F11' : 'transparent',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            variant === 'login'
              ? 'radial-gradient(ellipse 70% 60% at 50% 48%, rgba(241,240,236,0.08), transparent 65%)'
              : 'radial-gradient(ellipse 56% 68% at 84% 52%, rgba(214,211,206,0.18) 0%, rgba(120,118,114,0.08) 44%, rgba(15,15,17,0) 76%), radial-gradient(ellipse 90% 90% at 50% 50%, rgba(24,24,27,0.22) 0%, rgba(15,15,17,0.88) 100%)',
        }}
      />
      {variant !== 'login' ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg width='160' height='160' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M160 0H0v160' fill='none' stroke='rgba(255,255,255,0.042)' stroke-width='1'/%3E%3Cpath d='M0 0v6M0 0h6M160 0v6M154 0h6M0 154v6M0 160h6' stroke='rgba(255,255,255,0.16)' stroke-width='1'/%3E%3C/svg%3E\")",
            backgroundSize: '160px 160px',
            backgroundPosition: 'center top',
            opacity: 0.9,
          }}
        />
      ) : null}
      {allowWebgl && LazyR3fStage ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            opacity: variant === 'login' ? 0.84 : 1,
            transition: 'opacity 450ms ease',
          }}
        >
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

const styles = StyleSheet.create({
  nativeFallback: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.25,
  },
});

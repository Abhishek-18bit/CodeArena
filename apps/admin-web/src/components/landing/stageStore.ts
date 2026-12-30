export interface LandingMotionState {
  scrollProgress: number;
  targetPointerX: number;
  targetPointerY: number;
  pointerX: number;
  pointerY: number;
  cameraX: number;
  cameraY: number;
  cameraZOffset: number;
  fovDelta: number;
  groupOffsetX: number;
  groupOffsetY: number;
  groupOffsetZ: number;
  groupScale: number;
  stageOpacity: number;
  ideMix: number;
  telemetryMix: number;
  hiringMix: number;
  modalDepth: number;
}

export function createLandingMotionState(initialOpacity = 1): LandingMotionState {
  return {
    scrollProgress: 0,
    targetPointerX: 0,
    targetPointerY: 0,
    pointerX: 0,
    pointerY: 0,
    cameraX: 0,
    cameraY: 0,
    cameraZOffset: 0,
    fovDelta: 0,
    groupOffsetX: 0,
    groupOffsetY: 0,
    groupOffsetZ: 0,
    groupScale: 1,
    stageOpacity: initialOpacity,
    ideMix: 0,
    telemetryMix: 0,
    hiringMix: 0,
    modalDepth: 0,
  };
}

export function detectLowPowerOrReducedMotion(): boolean {
  if (typeof window === 'undefined') return true;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
  const coarsePointer = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  if (coarsePointer && window.innerWidth < 768) return true;
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : undefined;
  const mem =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory
      : undefined;
  if (typeof cores === 'number' && cores <= 2) return true;
  if (typeof mem === 'number' && mem <= 2) return true;
  return false;
}

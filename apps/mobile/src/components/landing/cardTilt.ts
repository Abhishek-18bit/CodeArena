export function attachCardTilt(elements: Array<HTMLElement | null | undefined>): () => void {
  if (typeof window === 'undefined') return () => {};
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return () => {};
  if (window.matchMedia?.('(pointer: coarse)').matches) return () => {};

  const cleanups: Array<() => void> = [];

  for (const el of elements) {
    if (!el) continue;
    el.style.transformStyle = 'preserve-3d';
    el.style.willChange = 'transform';

    const onMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;
      const rx = (-py * 4.4).toFixed(2);
      const ry = (px * 5.2).toFixed(2);
      el.style.transition = 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1)';
      el.style.transform = `perspective(960px) rotateX(${rx}deg) rotateY(${ry}deg) translateZ(4px)`;
    };

    const onLeave = () => {
      el.style.transition = 'transform 320ms cubic-bezier(0.16, 1, 0.3, 1)';
      el.style.transform = 'perspective(960px) rotateX(0deg) rotateY(0deg) translateZ(0px)';
    };

    el.addEventListener('pointermove', onMove, { passive: true });
    el.addEventListener('pointerleave', onLeave, { passive: true });
    cleanups.push(() => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      el.style.transform = '';
      el.style.transition = '';
      el.style.willChange = '';
      el.style.transformStyle = '';
    });
  }

  return () => cleanups.forEach((fn) => fn());
}

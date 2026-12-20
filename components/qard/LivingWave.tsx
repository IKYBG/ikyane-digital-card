'use client';

import { useEffect, useRef } from 'react';

const resting = 'M0 42C80 -4 110 37 200 27S330 10 400 8V64H0Z';

/** A single continuous shoreline: only the contour moves, never the content. */
export function LivingWave({ className = '' }: { className?: string }) {
  const svg = useRef<SVGSVGElement>(null);
  const path = useRef<SVGPathElement>(null);
  useEffect(() => {
    const element = svg.current;
    if (!element) return;
    const preference = matchMedia(
      '(prefers-reduced-motion: reduce), (update: slow), (pointer: coarse)',
    );
    let visible = false;
    let frame = 0;
    let previous = 0;
    let elapsed = 0;
    const tick = (now: number) => {
      if (previous) elapsed += Math.min(now - previous, 50);
      previous = now;
      const t = (elapsed / 1000) * 2;
      // Unequal overlapping periods avoid a mechanical back-and-forth loop.
      const swell = Math.sin(t * 0.58);
      const undertow = Math.sin(t * 0.37);
      const crest = Math.sin(t * 0.46);
      path.current?.setAttribute(
        'd',
        `M0 ${38 + 12 * swell}C${80 + 28 * undertow} ${-4 + 24 * crest} ${110 + 24 * swell} ${37 - 20 * undertow} 200 ${27 + 16 * crest}S${330 - 28 * crest} ${14 + 19 * swell} 400 ${12 + 10 * undertow}V64H0Z`,
      );
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      previous = 0;
      if (preference.matches) path.current?.setAttribute('d', resting);
      else if (visible && !document.hidden) frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        sync();
      },
      { rootMargin: '80px' },
    );
    observer.observe(element);
    preference.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      preference.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);
  return (
    <svg
      ref={svg}
      className={`living-wave ${className}`}
      viewBox="0 0 400 64"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path ref={path} d={resting} />
    </svg>
  );
}

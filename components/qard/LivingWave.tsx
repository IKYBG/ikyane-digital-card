'use client';

import { useEffect, useRef } from 'react';
import styles from './LivingWave.module.css';

// Extend the original contour beyond both edges so it can drift without gaps.
const contour =
  'M-100 35C-70 50 -40 65 0 42C80 -4 110 37 200 27S330 10 400 8C435 7 470 10 500 22V72H-100Z';

/** A shallow moving edge; the paper and its controls stay anchored. */
export function LivingWave({ className = '' }: { className?: string }) {
  const surface = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = surface.current;
    if (!node) return;
    let visible = false;
    const sync = () => {
      node.dataset.waveActive = String(visible && !document.hidden);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(node);
    document.addEventListener('visibilitychange', sync);
    return () => {
      node.dataset.waveActive = 'false';
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);
  return (
    <span
      ref={surface}
      className={`living-wave ${styles.surface} ${className}`}
      aria-hidden="true"
    >
      <span className={styles.contour}>
        <svg
          viewBox="-100 0 600 64"
          preserveAspectRatio="none"
          focusable="false"
        >
          <path d={contour} />
        </svg>
      </span>
    </span>
  );
}

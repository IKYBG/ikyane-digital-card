'use client';
import { useLayoutEffect, useRef } from 'react';
import { observeAmbientWindow, syncAmbient } from './ambientWindows';
import styles from './LivingBackground.module.css';

/** Shared across dashboard routes; colours come from BannerPalette's image sample. */
export function LivingBackground({
  compact = false,
}: {
  compact?: boolean | 'icon';
}) {
  const light = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (light.current) syncAmbient(light.current);
  }, [compact]);
  if (compact === 'icon')
    return (
      <span
        ref={observeAmbientWindow}
        className={styles.icon}
        aria-hidden="true"
      />
    );
  return (
    <div
      className={`${styles.background}${compact ? ` ${styles.dock}` : ''}`}
      ref={light}
      data-ambient-light=""
      aria-hidden="true"
    >
      <span className={styles.light} />
      <span className={styles.glow} />
      {!compact && <span className={styles.drift} />}
    </div>
  );
}

'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import type { ParticleImageRenderer } from '@/lib/qard/particle-image-renderer';
import styles from './particle-image.module.css';

/**
 * Original implementation of the visible Drift interaction: colour-sampled
 * dust, a continuous flow field, pointer momentum and lifetime-based renewal.
 * The server-rendered, art-directed picture remains the loading/error fallback.
 */
export function ParticleImage({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const canvas = root.querySelector('canvas')!;
    const surface =
      root.closest<HTMLElement>('[data-particle-surface]') ?? root;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let renderer: ParticleImageRenderer | undefined;
    let disposed = false;
    let visible = false;
    let generation = 0;
    let source = '';
    let failed = false;

    const active = () =>
      visible &&
      !document.hidden &&
      !motion.matches &&
      !document.querySelector('dialog:modal');
    const stop = () => {
      generation++;
      renderer?.dispose();
      renderer = undefined;
      source = '';
      root.dataset.particleReady = 'false';
    };
    const refresh = async () => {
      if (disposed || failed || !active()) return;
      const image = root.querySelector('img');
      if (!image?.complete || !image.naturalWidth) return;
      const currentSource = image.currentSrc || image.src;
      if (renderer && currentSource === source) {
        renderer.resize();
        renderer.setPlaying(true);
        return;
      }
      const request = ++generation;
      try {
        // Never delay the first paint or load a second copy of the photograph.
        const { createParticleImage } =
          await import('@/lib/qard/particle-image-renderer');
        if (disposed || request !== generation || !active()) return;
        renderer?.dispose();
        renderer = createParticleImage(canvas, image, surface);
        source = currentSource;
        if (renderer) {
          renderer.setPlaying(true);
          root.dataset.particleReady = 'true';
        } else {
          failed = true;
          root.dataset.particleReady = 'false';
        }
      } catch {
        // A disabled GPU, lost context or failed texture must never hide the photo.
        stop();
        failed = true;
      }
    };
    const sync = () => {
      if (motion.matches) stop();
      else if (active()) void refresh();
      else renderer?.setPlaying(false);
    };
    const onContextLost = (event: Event) => {
      event.preventDefault();
      stop();
      failed = true;
    };
    const onContextRestored = () => {
      failed = false;
      sync();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    const resize = new ResizeObserver(() => {
      if (active()) void refresh();
    });
    observer.observe(root);
    resize.observe(root);
    root.addEventListener('load', refresh, true);
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);
    document.addEventListener('visibilitychange', sync);
    document.addEventListener('toggle', sync, true);
    motion.addEventListener('change', sync);

    return () => {
      disposed = true;
      stop();
      observer.disconnect();
      resize.disconnect();
      root.removeEventListener('load', refresh, true);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      document.removeEventListener('visibilitychange', sync);
      document.removeEventListener('toggle', sync, true);
      motion.removeEventListener('change', sync);
    };
  }, []);

  return (
    <div ref={rootRef} className={styles.root} data-particle-image="drift">
      {children}
      <canvas className={styles.canvas} aria-hidden="true" />
    </div>
  );
}

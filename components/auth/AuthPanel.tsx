'use client';
import {
  questionFrames,
  questionTiming,
  resizeTiming,
} from '@/lib/qard/motion';

import { returnMotion } from '@/lib/qard/route-motion';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import styles from './auth-interactions.module.css';

/** Keep the live form interactive. No screenshots, duplicate inputs or exit delay. */
export function AuthPanel({ children }: { children: ReactNode }) {
  const path = usePathname();
  const previous = useRef(path);
  const frame = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const outer = frame.current;
    const inner = content.current;
    if (!outer || !inner) return;
    let { height, width } = inner.getBoundingClientRect();
    let animation: Animation | undefined;
    outer.style.height = `${height}px`;
    const observer = new ResizeObserver(() => {
      const bounds = inner.getBoundingClientRect();
      if (
        Math.abs(bounds.height - height) < 0.5 &&
        Math.abs(bounds.width - width) < 0.5
      )
        return;
      const from = outer.getBoundingClientRect().height;
      animation?.cancel();
      outer.style.height = `${bounds.height}px`;
      const resized = Math.abs(bounds.width - width) > 1;
      height = bounds.height;
      width = bounds.width;
      if (!resized && !matchMedia('(prefers-reduced-motion: reduce)').matches)
        animation = outer.animate(
          [{ height: `${from}px` }, { height: `${height}px` }],
          resizeTiming,
        );
    });
    observer.observe(inner);
    return () => {
      observer.disconnect();
      animation?.cancel();
    };
  }, []);

  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = path;
    if (from === path) return;
    const node = content.current;
    node
      ?.querySelector<HTMLHeadingElement>('h1')
      ?.focus({ preventScroll: true });
    if (
      !node ||
      returnMotion(from, path) ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const animation =
      from === '/login' && path === '/forgot-password'
        ? node.animate(
            [
              { clipPath: 'inset(48% 0 34% round 20px)' },
              { clipPath: 'inset(0% 0 0% round 0px)' },
            ],
            questionTiming,
          )
        : node.animate(questionFrames, questionTiming);
    return () => animation.cancel();
  }, [path]);

  return (
    <div ref={frame} className={styles.panel} data-edge-content>
      <div ref={content} className={styles.panelContent}>
        {children}
      </div>
    </div>
  );
}

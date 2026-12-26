'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { authDirection } from '@/lib/auth/motion';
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
    let height = inner.getBoundingClientRect().height;
    let width = inner.getBoundingClientRect().width;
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
          { duration: 360, easing: 'cubic-bezier(.22, 1, .36, 1)' },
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
    if (!node || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const direction = authDirection(from, path);
    const animation = node.animate(
      [
        { opacity: 0.65, transform: `translate3d(${direction * 14}px, 0, 0)` },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' },
      ],
      { duration: 360, easing: 'cubic-bezier(.22, 1, .36, 1)' },
    );
    return () => animation.cancel();
  }, [path]);

  return (
    <div ref={frame} className={styles.panel}>
      <div ref={content} className={styles.panelContent}>
        {children}
      </div>
    </div>
  );
}

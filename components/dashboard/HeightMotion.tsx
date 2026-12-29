'use client';
import { resizeTiming } from '@/lib/qard/motion';
import { useLayoutEffect, useRef, type ReactNode } from 'react';

/** Animate real flow height so everything below follows the content, including
 * a collapse near the bottom of a small viewport. No transforms on text. */
export function HeightMotion({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const outer = box.current;
    const inner = content.current;
    if (!outer || !inner) return;
    let animation: Animation | undefined;
    let previous: number | undefined;
    // The observer reports layout pixels even inside a scaled route. Use
    // natural height until its first delivery, without forcing a layout.
    const observer = new ResizeObserver(([entry]) => {
      const next =
        entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height;
      if (previous === undefined) {
        previous = next;
        outer.style.height = `${next}px`;
        return;
      }
      if (Math.abs(next - previous) < 0.5) return;
      const from =
        animation?.playState === 'running'
          ? parseFloat(getComputedStyle(outer).height) || previous
          : previous;
      animation?.cancel();
      outer.style.height = `${next}px`;
      previous = next;
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
        animation = outer.animate(
          [{ height: `${from}px` }, { height: `${next}px` }],
          resizeTiming,
        );
    });
    observer.observe(inner);
    return () => {
      observer.disconnect();
      animation?.cancel();
    };
  }, []);
  return (
    <div ref={box} className={`q-height-motion ${className}`}>
      <div ref={content}>{children}</div>
    </div>
  );
}

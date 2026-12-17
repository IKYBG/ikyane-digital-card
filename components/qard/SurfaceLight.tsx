'use client';
import { useEffect, useRef } from 'react';

/** Reflected daylight, independent of content; sleeps outside the viewport. */
export function SurfaceLight() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => {
      node.dataset.ambientOffscreen = String(!entry.isIntersecting);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <span ref={ref} className="q-surface-light" aria-hidden="true" />;
}

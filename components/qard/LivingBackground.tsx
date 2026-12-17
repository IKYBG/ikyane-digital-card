'use client';
import { useEffect } from 'react';
import { motion, useReducedMotion, useSpring } from 'motion/react';

/** A single light surface: slow ambient drift, plus restrained pointer parallax. */
export function LivingBackground() {
  const reduced = useReducedMotion();
  const x = useSpring(0, { stiffness: 45, damping: 24 });
  const y = useSpring(0, { stiffness: 45, damping: 24 });
  useEffect(() => {
    if (reduced || !matchMedia('(pointer: fine)').matches) return;
    const move = (event: PointerEvent) => {
      if (document.hidden) return;
      x.set((event.clientX / innerWidth - 0.5) * 12);
      y.set((event.clientY / innerHeight - 0.5) * 8);
    };
    const reset = () => {
      x.set(0);
      y.set(0);
    };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('blur', reset);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('blur', reset);
    };
  }, [reduced, x, y]);
  return (
    <motion.div
      className="dashboard-background-shade"
      aria-hidden="true"
      style={reduced ? undefined : { x, y }}
    />
  );
}

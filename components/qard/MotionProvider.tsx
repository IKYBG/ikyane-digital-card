'use client';
import { MotionConfig, motion, useReducedMotion } from 'motion/react';
import { usePathname } from 'next/navigation';
import { qardMotion } from '@/lib/qard/motion';

export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={qardMotion.spring}>
      {children}
    </MotionConfig>
  );
}

/** The persistent navigation stays in place; only the destination content enters. */
export function RouteStage({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const reduced = useReducedMotion();
  return (
    <motion.div
      key={path}
      className="route-stage"
      initial={reduced ? false : { opacity: 0, y: 7 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: qardMotion.page, ease: qardMotion.ease }}
    >
      {children}
    </motion.div>
  );
}

'use client';

import * as motion from 'motion/react-m';
import { useReducedMotion } from 'motion/react';

/** Move the selection on the compositor instead of laying out both edges. */
export function NavBubble({ index }: { index: number }) {
  const reduced = useReducedMotion();
  return (
    <span className="nav-bubble-track" aria-hidden="true">
      <motion.i
        initial={false}
        style={{ left: 0, right: 'auto', width: '20%' }}
        animate={{ x: `${index * 100}%` }}
        transition={{ duration: reduced ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
      />
    </span>
  );
}

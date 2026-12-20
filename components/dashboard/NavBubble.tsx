'use client';

import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

/** Each edge follows its own rhythm, including when a movement is interrupted. */
export function NavBubble({ index }: { index: number }) {
  const reduced = useReducedMotion();
  const [movement, setMovement] = useState({ index, forward: true });
  if (movement.index !== index) {
    setMovement({ index, forward: index > movement.index });
  }
  const forward = movement.forward;
  const leading = {
    duration: reduced ? 0 : 0.36,
    ease: [0.22, 1, 0.36, 1] as const,
  };
  const trailing = {
    duration: reduced ? 0 : 0.46,
    ease: [0.22, 1, 0.36, 1] as const,
  };
  return (
    <span className="nav-bubble-track" aria-hidden="true">
      <motion.i
        initial={false}
        animate={{ left: `${index * 20}%`, right: `${(4 - index) * 20}%` }}
        transition={{
          left: forward ? trailing : leading,
          right: forward ? leading : trailing,
        }}
      />
    </span>
  );
}

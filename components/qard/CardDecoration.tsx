'use client';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import * as motion from 'motion/react-m';
import { CardOrnament } from './CardOrnament';
export function CardDecoration({
  motif,
  still,
}: {
  motif?: string;
  still?: boolean;
}) {
  const reduced = useReducedMotion();
  return (
    <div className="card-decoration" aria-hidden="true">
      <AnimatePresence initial={false}>
        <motion.div
          key={motif ?? 'none'}
          className="card-decoration-layer"
          initial={{ opacity: reduced ? 1 : 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.38, ease: 'easeOut' }}
        >
          <CardOrnament motif={motif} still={still} />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

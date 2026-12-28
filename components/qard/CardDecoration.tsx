'use client';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import * as motion from 'motion/react-m';
import { CardOrnament } from './CardOrnament';
import { useRef } from 'react';
import { usePreviewTexture } from './usePreviewTexture';

type DecorationProps = {
  motif?: string;
  still?: boolean;
  liveMaterial?: string;
};

// Each cross-fading layer owns its texture until its exit finishes. A new
// choice must not turn the outgoing canvas back into a live lighting filter.
function LiveOrnament({ motif, still, liveMaterial }: DecorationProps) {
  const surface = useRef<HTMLDivElement>(null);
  usePreviewTexture(surface, `${liveMaterial}:${still}`);
  return (
    <div ref={surface} className="live-ornament">
      <CardOrnament motif={motif} still={still} />
    </div>
  );
}

export function CardDecoration({
  motif,
  still,
  liveMaterial,
}: DecorationProps) {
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
          {liveMaterial && motif && motif !== 'none' ? (
            <LiveOrnament
              motif={motif}
              still={still}
              liveMaterial={liveMaterial}
            />
          ) : (
            <CardOrnament motif={motif} still={still} />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

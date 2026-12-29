'use client';
import { qardMotion } from '@/lib/qard/motion';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import * as motion from 'motion/react-m';
import { CardOrnament } from './CardOrnament';
import { useRef, useSyncExternalStore } from 'react';
import { usePreviewTexture } from './usePreviewTexture';

// A preloaded trace can arrive while a streamed page is still hydrating.
// Match its server markup on that pass. Client-only previews can use the
// warm trace immediately, without a blank frame.
const noSubscription = () => () => {};
const client = () => true;
const server = () => false;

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
  const hydrated = useSyncExternalStore(noSubscription, client, server);
  const visibleMotif = hydrated ? motif : undefined;
  return (
    <div className="card-decoration" aria-hidden="true">
      <AnimatePresence initial={false}>
        <motion.div
          key={motif ?? 'none'}
          className="card-decoration-layer"
          initial={{ opacity: reduced ? 1 : 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{
            duration: reduced ? 0 : qardMotion.page,
            ease: qardMotion.ease,
          }}
        >
          {liveMaterial && motif && motif !== 'none' ? (
            <LiveOrnament
              motif={visibleMotif}
              still={still}
              liveMaterial={liveMaterial}
            />
          ) : (
            <CardOrnament motif={visibleMotif} still={still} />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

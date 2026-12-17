'use client';
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { WorkspaceSkeleton } from './WorkspaceSkeleton';
import { qardMotion } from '@/lib/qard/motion';

const workspaceOrder = [
  'home',
  'editor',
  'links',
  'appearance',
  'analytics',
  'qr',
  'settings',
];
const position = (path: string) =>
  workspaceOrder.indexOf(path.split('/')[2] || 'home');

const LoadingContext = createContext<React.Dispatch<
  React.SetStateAction<string | null>
> | null>(null);

export function WorkspaceStage({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [loadingPath, setLoadingPath] = useState<string | null>(null);
  const reduced = useReducedMotion();
  const loading = loadingPath === path;
  const content = useRef<HTMLDivElement>(null);
  const previous = useRef(path);
  const revealed = useRef(path);
  const direction = useRef(1);

  useLayoutEffect(() => {
    if (previous.current !== path) {
      direction.current = position(path) >= position(previous.current) ? 1 : -1;
      previous.current = path;
    }
    const node = content.current;
    // Wait for real streamed content, not a second entrance of the skeleton.
    if (
      !node ||
      loading ||
      node.querySelector('.workspace-loading-reserve') ||
      revealed.current === path
    )
      return;
    revealed.current = path;
    if (reduced) return;
    const horizontal = matchMedia('(max-width: 1000px)').matches;
    const offset = direction.current * (horizontal ? 18 : 12);
    node.dataset.navigationDirection =
      direction.current > 0 ? 'forward' : 'back';
    const arrival = node.animate(
      [
        {
          opacity: 0.45,
          translate: horizontal ? `${offset}px 0` : `0 ${offset}px`,
        },
        { opacity: 1, translate: '0 0' },
      ],
      {
        duration: qardMotion.page * 1000,
        easing: 'cubic-bezier(.22, 1, .36, 1)',
      },
    );
    // A new navigation interrupts this movement; no queued transition or delay.
    return () => arrival.cancel();
  }, [path, children, loading, reduced]);
  return (
    <LoadingContext.Provider value={setLoadingPath}>
      <div
        className="workspace-stage"
        data-workspace-route={path}
        data-loading={loading}
        aria-busy={loading}
      >
        <div className="workspace-content" key={path} ref={content}>
          {children}
        </div>
        <AnimatePresence initial={false}>
          {loading && (
            <motion.div
              key={path}
              className="workspace-loading-overlay"
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{
                duration: reduced ? 0 : qardMotion.surface,
                ease: qardMotion.ease,
              }}
            >
              <WorkspaceSkeleton path={path} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </LoadingContext.Provider>
  );
}

export function WorkspaceLoading() {
  const path = usePathname();
  const report = useContext(LoadingContext);
  useLayoutEffect(() => {
    report?.(path);
    return () => report?.((current) => (current === path ? null : current));
  }, [path, report]);
  return (
    <output
      className="workspace-loading-reserve"
      aria-label="Chargement de votre Qard"
    >
      <WorkspaceSkeleton path={path} />
      <span className="sr-only">Chargement…</span>
    </output>
  );
}

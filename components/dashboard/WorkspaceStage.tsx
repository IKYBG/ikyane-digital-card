'use client';
import { createContext, useContext, useLayoutEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { WorkspaceSkeleton } from './WorkspaceSkeleton';
import { qardMotion } from '@/lib/qard/motion';

const LoadingContext = createContext<React.Dispatch<
  React.SetStateAction<string | null>
> | null>(null);

export function WorkspaceStage({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [loadingPath, setLoadingPath] = useState<string | null>(null);
  const reduced = useReducedMotion();
  const loading = loadingPath === path;
  return (
    <LoadingContext.Provider value={setLoadingPath}>
      <div
        className="workspace-stage"
        data-workspace-route={path}
        data-loading={loading}
        aria-busy={loading}
      >
        <div className="workspace-content" key={path}>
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

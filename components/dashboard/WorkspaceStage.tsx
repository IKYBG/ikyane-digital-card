'use client';
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
} from 'react';
import { usePathname } from 'next/navigation';
import { useReducedMotion } from 'motion/react';
import { WorkspaceSkeleton } from './WorkspaceSkeleton';
import { useAuthArrival } from '@/components/qard/MotionProvider';

// Match the sidebar order, including its secondary destinations.
const routeOrder = [
  '/dashboard',
  '/dashboard/editor',
  '/dashboard/links',
  '/dashboard/appearance',
  '/dashboard/analytics',
  '/dashboard/qr',
  '/dashboard/settings',
];
const routeIndex = (path: string) =>
  routeOrder.findIndex(
    (route) =>
      path === route ||
      (route !== '/dashboard' && path.startsWith(`${route}/`)),
  );

const LoadingContext = createContext<((loading: boolean) => void) | null>(null);

/** Loading boundaries report their lifecycle; no observer scans animated DOM. */
export function WorkspaceStage({ children }: { children: React.ReactNode }) {
  const authArrival = useAuthArrival();
  const path = usePathname();
  const reduced = useReducedMotion();
  const content = useRef<HTMLDivElement>(null);
  const loading = useRef(false);
  const animation = useRef<Animation | null>(null);
  const frame = useRef(0);
  const firstArrival = useRef(true);
  const previousPath = useRef(path);
  const direction = useRef(0);

  const cancel = useCallback(() => {
    cancelAnimationFrame(frame.current);
    animation.current?.cancel();
    animation.current = null;
  }, []);
  const reveal = useCallback(() => {
    cancel();
    frame.current = requestAnimationFrame(() => {
      const node = content.current;
      if (!node || loading.current) return;
      const fromLogin =
        (authArrival?.consume() ?? false) || firstArrival.current;
      firstArrival.current = false;
      const offset = direction.current * 12;
      direction.current = 0;
      if (reduced) return;
      // One compositor-only entrance; the destination remains interactive.
      animation.current = node.animate(
        [
          {
            opacity: fromLogin ? 0 : 0.35,
            transform:
              fromLogin || !offset
                ? 'translate3d(0, 8px, 0)'
                : `translate3d(${offset}px, 0, 0)`,
          },
          { opacity: 1, transform: 'translate3d(0, 0, 0)' },
        ],
        {
          duration: fromLogin ? 260 : 220,
          easing: 'cubic-bezier(.22, 1, .36, 1)',
        },
      );
    });
  }, [authArrival, cancel, reduced]);
  const reportLoading = useCallback(
    (pending: boolean) => {
      loading.current = pending;
      content.current?.parentElement?.setAttribute(
        'aria-busy',
        String(pending),
      );
      if (pending) cancel();
      else reveal();
    },
    [cancel, reveal],
  );

  useLayoutEffect(() => {
    if (previousPath.current !== path) {
      const from = routeIndex(previousPath.current),
        to = routeIndex(path);
      direction.current = from < 0 || to < 0 ? 0 : Math.sign(to - from);
      previousPath.current = path;
    }
    if (!loading.current) reveal();
    return cancel;
  }, [path, reveal, cancel]);

  return (
    <LoadingContext.Provider value={reportLoading}>
      <div className="workspace-stage" data-workspace-route={path}>
        <div className="workspace-content" ref={content}>
          {children}
        </div>
      </div>
    </LoadingContext.Provider>
  );
}

export function WorkspaceLoading() {
  const path = usePathname();
  const reportLoading = useContext(LoadingContext);
  useLayoutEffect(() => {
    reportLoading?.(true);
    return () => reportLoading?.(false);
  }, [reportLoading]);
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

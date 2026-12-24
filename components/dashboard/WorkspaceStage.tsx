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
  const animations = useRef<Animation[]>([]);
  const revision = useRef(0);
  const firstArrival = useRef(true);
  const previousPath = useRef(path);
  const direction = useRef(0);

  const cancel = useCallback(() => {
    revision.current += 1;
    animations.current.forEach((animation) => animation.cancel());
    animations.current = [];
  }, []);
  const reveal = useCallback(() => {
    cancel();
    // Coalesce the route commit and Suspense cleanup before the first paint.
    // Prepare the starting transform in this commit turn, rather than leaving
    // the resting position visible until a later animation frame.
    const scheduled = revision.current;
    queueMicrotask(() => {
      if (scheduled !== revision.current) return;
      const node = content.current;
      if (!node || loading.current) return;
      const fromLogin =
        (authArrival?.consume() ?? false) || firstArrival.current;
      firstArrival.current = false;
      const offset = direction.current * 8;
      direction.current = 0;
      if (reduced) return;
      if (fromLogin) {
        // Animate a few independent blocks once, after streamed content is ready.
        // No layout reads, artificial loading delay or animation on every child.
        const blocks = Array.from(
          node.querySelectorAll<HTMLElement>('[data-workspace-arrival]'),
        ).slice(0, 6);
        animations.current = (blocks.length ? blocks : [node]).map(
          (block, index) =>
            block.animate(
              [
                { opacity: 0, transform: 'translate3d(0, 8px, 0)' },
                { opacity: 1, transform: 'translate3d(0, 0, 0)' },
              ],
              {
                duration: 360,
                delay: index * 45,
                easing: 'cubic-bezier(.22, 1, .36, 1)',
                fill: 'backwards',
              },
            ),
        );
        return;
      }
      if (!offset) return;
      // Sidebar navigation stays opaque: fading the entire page exposed the
      // dark backdrop on every click, perceived as a black flash.
      animations.current = [
        node.animate(
          [
            { transform: `translate3d(${offset}px, 0, 0)` },
            { transform: 'translate3d(0, 0, 0)' },
          ],
          { duration: 360, easing: 'cubic-bezier(.22, 1, .36, 1)' },
        ),
      ];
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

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
import { playAfterLayout } from '@/lib/qard/paint-motion';
import { useAuthArrival } from '@/components/qard/MotionProvider';

const routeOrder = [
  '/dashboard',
  '/dashboard/editor',
  '/dashboard/links',
  '/dashboard/appearance',
  '/dashboard/menu',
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
const ReadyContext = createContext<((route: string) => void) | null>(null);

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
  const requestedPath = useRef(path);
  const readyPath = useRef<string | null>(null);
  const shownPath = useRef<string | null>(null);
  const scrollRequested = useRef<string | null>(null);

  useLayoutEffect(() => {
    const remember = (event: MouseEvent) => {
      if (
        event.button ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey
      )
        return;
      const link =
        event.target instanceof Element
          ? event.target.closest('a[href]')
          : null;
      if (
        !(link instanceof HTMLAnchorElement) ||
        link.target ||
        link.hasAttribute('download')
      )
        return;
      const next = new URL(link.href);
      if (
        next.origin === location.origin &&
        next.pathname.startsWith('/dashboard')
      )
        scrollRequested.current = next.pathname;
    };
    const preserveHistory = () => {
      scrollRequested.current = null;
    };
    document.addEventListener('click', remember, true);
    window.addEventListener('popstate', preserveHistory);
    return () => {
      document.removeEventListener('click', remember, true);
      window.removeEventListener('popstate', preserveHistory);
    };
  }, []);

  const cancel = useCallback(() => {
    revision.current += 1;
    animations.current.forEach((animation) => animation.cancel());
    animations.current = [];
    if (typeof document !== 'undefined')
      delete document.documentElement.dataset.workspaceMoving;
  }, []);
  const reveal = useCallback(() => {
    // Repeated ready signals must not interrupt a slide already in progress.
    if (shownPath.current === requestedPath.current) return;
    cancel();
    // Coalesce the route commit and Suspense cleanup before the first paint.
    // Prepare the starting transform in this commit turn, rather than leaving
    // the resting position visible until a later animation frame.
    const scheduled = revision.current;
    queueMicrotask(() => {
      if (scheduled !== revision.current) return;
      const node = content.current;
      if (
        !node ||
        loading.current ||
        readyPath.current !== requestedPath.current ||
        shownPath.current === requestedPath.current
      )
        return;
      const fromLogin =
        (authArrival?.consume() ?? false) || firstArrival.current;
      firstArrival.current = false;
      const from = routeIndex(shownPath.current ?? requestedPath.current);
      const to = routeIndex(requestedPath.current);
      const offset = (from < 0 || to < 0 ? 0 : Math.sign(to - from)) * 24;
      // The dock changes sections, not anchors within a section. Next's default
      // scroll-to-first-page-node can move the persistent header under the notch.
      if (
        scrollRequested.current === requestedPath.current &&
        typeof window !== 'undefined'
      )
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      scrollRequested.current = null;
      shownPath.current = requestedPath.current;
      if (reduced) return;
      if (fromLogin) {
        // Animate a few independent blocks once, after streamed content is ready.
        // The greeting anchors the arrival; identity, actions and sharing settle
        // into place next. No loading delay, layout animation or blur.
        const blocks = Array.from(
          node.querySelectorAll<HTMLElement>('[data-workspace-arrival]'),
        ).slice(0, 6);
        animations.current = (blocks.length ? blocks : [node]).map(
          (block, index) =>
            block.animate(
              [
                {
                  opacity: 0,
                  transform: `translate3d(0, ${6}px, 0)`,
                },
                { opacity: 1, transform: 'translate3d(0, 0, 0)' },
              ],
              {
                duration: 280,
                delay: index * 30,
                easing: 'cubic-bezier(.22, .65, .25, 1)',
                fill: 'backwards',
              },
            ),
        );
        return;
      }
      if (!offset) return;
      if (typeof document !== 'undefined')
        document.documentElement.dataset.workspaceMoving = 'true';
      animations.current = [
        playAfterLayout(
          node.animate(
            [
              { opacity: 0.48, transform: `translate3d(${offset}px, 0, 0)` },
              { opacity: 1, transform: 'translate3d(0, 0, 0)' },
            ],
            {
              duration: 320,
              easing: 'cubic-bezier(.27,.58,.28,1)',
            },
          ),
        ),
      ];
      void Promise.allSettled(
        animations.current.map((animation) => animation.finished),
      ).then(() => {
        if (scheduled === revision.current && typeof document !== 'undefined')
          delete document.documentElement.dataset.workspaceMoving;
      });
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

  const reportReady = useCallback(
    (route: string) => {
      readyPath.current = route;
      reveal();
    },
    [reveal],
  );

  useLayoutEffect(() => {
    requestedPath.current = path;
    if (!loading.current) reveal();
    return cancel;
  }, [path, reveal, cancel]);

  return (
    <LoadingContext.Provider value={reportLoading}>
      <ReadyContext.Provider value={reportReady}>
        <div className="workspace-stage" data-workspace-route={path}>
          <div className="workspace-content" ref={content}>
            {children}
          </div>
        </div>
      </ReadyContext.Provider>
    </LoadingContext.Provider>
  );
}

/** Lives inside the resolved page, so a route update cannot animate old content. */
export function WorkspaceReady({ route }: { route: string }) {
  const reportReady = useContext(ReadyContext);
  useLayoutEffect(() => {
    reportReady?.(route);
  }, [reportReady, route]);
  return null;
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

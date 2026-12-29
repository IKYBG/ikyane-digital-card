'use client';
import { pushEase, pushFrames, pushTiming, sheetEase } from '@/lib/qard/motion';
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
} from 'react';
import { usePathname } from 'next/navigation';
import { useReducedMotion } from 'motion/react';
import { WorkspaceSkeleton, type SkeletonLayout } from './WorkspaceSkeleton';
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

function travel(previous: string | null, path: string) {
  const from = routeIndex(previous ?? path);
  const to = routeIndex(path);
  const direction = from < 0 || to < 0 ? 0 : Math.sign(to - from);
  // Only a detail screen travels a whole width. Keep the dock fixed.
  const distance = to >= 5 && from < to ? 100 : from >= 5 && to === 4 ? 30 : 12;
  return { direction, distance };
}

const LoadingContext = createContext<((loading: boolean) => void) | null>(null);
const LayoutContext = createContext<SkeletonLayout>({});
const ReadyContext = createContext<((route: string) => void) | null>(null);

/** Loading boundaries report their lifecycle; no observer scans animated DOM. */
export function WorkspaceStage({
  children,
  skeleton = {},
}: {
  children: React.ReactNode;
  skeleton?: SkeletonLayout;
}) {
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

  const fallback = useRef<HTMLElement | null>(null);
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
    content.current?.parentElement
      ?.querySelector?.(':scope > .workspace-outgoing-skeleton')
      ?.remove();
    if (typeof document !== 'undefined')
      delete document.documentElement.dataset.workspaceMoving;
  }, []);
  const reveal = useCallback(() => {
    // Repeated ready signals must not interrupt a slide already in progress.
    if (
      shownPath.current === requestedPath.current &&
      fallback.current?.dataset.loadingPath !== requestedPath.current
    )
      return;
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
        (shownPath.current === requestedPath.current &&
          fallback.current?.dataset.loadingPath !== requestedPath.current)
      )
        return;
      const fromLogin =
        (authArrival?.consume() ?? false) || firstArrival.current;
      firstArrival.current = false;
      const { direction, distance } = travel(
        shownPath.current,
        requestedPath.current,
      );
      // The dock changes sections, not anchors within a section. Next's default
      // scroll-to-first-page-node can move the persistent header under the notch.
      if (
        scrollRequested.current === requestedPath.current &&
        typeof window !== 'undefined'
      )
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      scrollRequested.current = null;
      shownPath.current = requestedPath.current;
      const placeholder = fallback.current;
      fallback.current = null;
      if (reduced) return;
      const welcome = fromLogin && requestedPath.current === '/dashboard';
      // The loading page is already at its destination. Dissolve in place,
      // never replay the entry slide on top of it. Only keep an inert copy
      // for this exact route, outside the layout and the focus order.
      if (
        placeholder?.dataset.loadingPath === requestedPath.current &&
        node.parentElement
      ) {
        const layer = placeholder.cloneNode(true) as HTMLElement;
        layer.className = 'workspace-outgoing-skeleton';
        layer.removeAttribute('data-loading-path');
        node.parentElement.append(layer);
        const fade = layer.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 230,
          easing: pushEase,
          fill: 'forwards',
        });
        animations.current = [fade];
        void fade.finished.then(
          () => layer.remove(),
          () => layer.remove(),
        );
        // On first entry the home blocks settle behind the dissolving
        // skeleton. Subsequent refreshes only need the dissolve.
        if (!welcome) return;
      }
      if (fromLogin) {
        // Animate a few independent blocks once, after streamed content is ready.
        // The greeting anchors the arrival; identity, actions and sharing settle
        // into place next. No loading delay, layout animation or blur.
        const blocks = Array.from(
          node.querySelectorAll<HTMLElement>('[data-workspace-arrival]'),
        ).slice(0, 6);
        (blocks.length ? blocks : [node]).forEach((block, index) => {
          const entry = block.animate(
            [
              {
                opacity: 0,
                transform: `translate3d(0, ${welcome ? 22 : 8}px, 0)`,
              },
              { opacity: 1, transform: 'translate3d(0, 0, 0)' },
            ],
            {
              duration: welcome ? 540 : 350,
              delay: index * (welcome ? 52 : 24),
              easing: welcome ? sheetEase : pushEase,
              fill: 'backwards',
            },
          );
          animations.current.push(welcome ? playAfterLayout(entry) : entry);
        });
        return;
      }
      if (!direction) return;
      if (typeof document !== 'undefined')
        document.documentElement.dataset.workspaceMoving = 'true';
      animations.current = [
        playAfterLayout(
          node.animate(pushFrames(direction, distance), pushTiming),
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
      if (pending) {
        cancel();
        const skeleton =
          content.current?.querySelector?.<HTMLElement>(
            '.workspace-loading-reserve',
          ) ?? null;
        fallback.current = skeleton;
        if (
          skeleton &&
          scrollRequested.current === skeleton.dataset.loadingPath
        ) {
          window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
          scrollRequested.current = null;
        }
      } else reveal();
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
    // During streaming React may replace the server fallback without ever
    // mounting its client effects. Retain the matching node from the layout.
    const streamed = content.current?.querySelector?.<HTMLElement>(
      '.workspace-loading-reserve',
    );
    if (streamed?.dataset.loadingPath === path) fallback.current = streamed;
    else if (fallback.current?.dataset.loadingPath !== path)
      fallback.current = null;
    // A streamed screen and its placeholder travel on the same parent.
    // The content may arrive mid-flight. Its dissolve must neither cancel
    // this animation nor start a second push.
    let streamingPush: Animation | undefined;
    const stage = content.current?.parentElement;
    if (streamed?.dataset.loadingPath === path && stage && !reduced) {
      const { direction, distance } = travel(shownPath.current, path);
      if (direction)
        streamingPush = playAfterLayout(
          stage.animate(pushFrames(direction, distance), pushTiming),
        );
    }
    // A streamed swap precedes hydration by one or more paints. Observe just
    // this boundary until removal, never mutations inside the live screen.
    let boundary: MutationObserver | undefined;
    if (
      streamed?.parentElement &&
      firstArrival.current &&
      !loading.current &&
      !reduced
    ) {
      boundary = new MutationObserver(() => {
        if (streamed.isConnected) return;
        boundary?.disconnect();
        if (requestedPath.current === path && fallback.current === streamed) {
          readyPath.current = path;
          reveal();
        }
      });
      boundary.observe(streamed.parentElement, { childList: true });
    }
    if (!loading.current) reveal();
    return () => {
      boundary?.disconnect();
      streamingPush?.cancel();
      cancel();
    };
  }, [path, reveal, cancel, reduced]);

  return (
    <LoadingContext.Provider value={reportLoading}>
      <ReadyContext.Provider value={reportReady}>
        <div className="workspace-stage" data-workspace-route={path}>
          <div className="workspace-content" ref={content}>
            <LayoutContext.Provider value={skeleton}>
              {children}
            </LayoutContext.Provider>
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
  const layout = useContext(LayoutContext);
  useLayoutEffect(() => {
    reportLoading?.(true);
    return () => reportLoading?.(false);
  }, [reportLoading]);
  return (
    <>
      <div
        className="workspace-loading-reserve"
        data-loading-path={path}
        inert
        aria-hidden="true"
      >
        <WorkspaceSkeleton path={path} {...layout} />
      </div>
      <output className="sr-only">Chargement de votre Qard…</output>
    </>
  );
}

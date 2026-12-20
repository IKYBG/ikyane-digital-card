'use client';
import { useLayoutEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useReducedMotion } from 'motion/react';
import { WorkspaceSkeleton } from './WorkspaceSkeleton';
import { useAuthArrival } from '@/components/qard/MotionProvider';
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

/** Keep Next's route boundary mounted; only the settled destination is animated. */
export function WorkspaceStage({ children }: { children: React.ReactNode }) {
  const authArrival = useAuthArrival();
  const path = usePathname();
  const reduced = useReducedMotion();
  const content = useRef<HTMLDivElement>(null);
  const previous = useRef(path);
  const firstArrival = useRef(true);

  useLayoutEffect(() => {
    const node = content.current;
    if (!node) return;
    const authenticatedArrival = authArrival?.consume() ?? false;
    const changed = previous.current !== path;
    if (changed) firstArrival.current = false;
    const direction = position(path) >= position(previous.current) ? 1 : -1;
    previous.current = path;
    let arrival: Animation | undefined;
    let started = false;
    let sawLoading = false;

    const reveal = () => {
      // Next can retain hidden route DOM. Only a visible fallback is loading.
      const loading = Array.from(
        node.querySelectorAll('.workspace-loading-reserve'),
      ).some((fallback) => fallback.getClientRects().length > 0);
      node.parentElement?.setAttribute('aria-busy', String(loading));
      if (loading) sawLoading = true;
      if (loading || started) return;
      started = true;
      observer.disconnect();
      const fromLogin = firstArrival.current || authenticatedArrival;
      if ((!changed && !fromLogin) || reduced) {
        if (reduced) firstArrival.current = false;
        return;
      }
      const horizontal = matchMedia('(max-width: 1000px)').matches;
      const offset = direction * (horizontal ? 12 : 8);
      node.dataset.navigationDirection = direction > 0 ? 'forward' : 'back';
      if (sawLoading) node.dataset.loadingReveal = 'true';
      arrival = node.animate(
        [
          {
            opacity: sawLoading ? 0.85 : fromLogin ? 0 : 0.75,
            ...(sawLoading ? { maskPosition: '100% 0' } : {}),
            transform: fromLogin
              ? 'translate3d(0, 16px, 0)'
              : horizontal
                ? `translate3d(${offset}px, 0, 0)`
                : `translate3d(0, ${offset}px, 0)`,
          },
          {
            opacity: 1,
            transform: 'translate3d(0, 0, 0)',
            ...(sawLoading ? { maskPosition: '0% 0' } : {}),
          },
        ],
        {
          duration: sawLoading ? 560 : fromLogin ? 340 : qardMotion.page * 1000,
          easing: 'cubic-bezier(.25, .46, .45, .94)',
        },
      );
      arrival.onfinish = () => {
        firstArrival.current = false;
        delete node.dataset.loadingReveal;
      };
    };
    // Streaming can settle without rerendering this shared layout. Observe only
    // until ready; form edits and late previews must never cancel the arrival.
    const observer = new MutationObserver(reveal);
    observer.observe(node, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['hidden', 'style'],
    });
    reveal();
    return () => {
      observer.disconnect();
      arrival?.cancel();
      delete node.dataset.loadingReveal;
    };
  }, [path, reduced, authArrival]);

  return (
    <div className="workspace-stage" data-workspace-route={path}>
      <div className="workspace-content" ref={content}>
        {children}
      </div>
    </div>
  );
}

export function WorkspaceLoading() {
  const path = usePathname();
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

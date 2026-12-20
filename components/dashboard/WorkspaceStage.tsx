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
  const outgoing = useRef<HTMLDivElement>(null);
  const previous = useRef(path);
  const firstArrival = useRef(true);

  useLayoutEffect(() => {
    const node = content.current;
    const overlay = outgoing.current;
    if (!node) return;
    const authenticatedArrival = authArrival?.consume() ?? false;
    const changed = previous.current !== path;
    if (changed) firstArrival.current = false;
    const direction = position(path) >= position(previous.current) ? 1 : -1;
    previous.current = path;
    let arrival: Animation | undefined;
    let departure: Animation | undefined;
    let silhouette: Node | undefined;
    let started = false;
    let sawLoading = false;

    const reveal = () => {
      // Next can retain hidden route DOM. Only a visible fallback is loading.
      const fallback = Array.from(
        node.querySelectorAll('.workspace-loading-reserve'),
      ).find((fallback) => fallback.getClientRects().length > 0);
      const loading = Boolean(fallback);
      node.parentElement?.setAttribute('aria-busy', String(loading));
      if (fallback) {
        if (!sawLoading) {
          arrival?.cancel();
          departure?.cancel();
          overlay?.replaceChildren();
          silhouette = fallback.cloneNode(true);
        }
        sawLoading = true;
        started = false;
      }
      if (loading || started) return;
      started = true;
      const fromLogin = firstArrival.current || authenticatedArrival;
      const loaded = sawLoading;
      sawLoading = false;
      if ((!changed && !fromLogin && !loaded) || reduced) {
        if (reduced) firstArrival.current = false;
        return;
      }
      // Retain only the outgoing placeholders during the short crossfade.
      // The destination stays interactive and is never duplicated.
      if (loaded && silhouette && overlay) {
        overlay.replaceChildren(silhouette);
        silhouette = undefined;
        departure = overlay.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 180,
          easing: 'ease-out',
          fill: 'forwards',
        });
        departure.onfinish = () => overlay.replaceChildren();
      }
      const horizontal = matchMedia('(max-width: 1000px)').matches;
      const offset = direction * (horizontal ? 12 : 8);
      node.dataset.navigationDirection = direction > 0 ? 'forward' : 'back';
      arrival = node.animate(
        [
          {
            opacity: loaded ? 0 : fromLogin ? 0 : 0.85,
            transform: loaded
              ? 'translate3d(0, 0, 0)'
              : fromLogin
                ? 'translate3d(0, 16px, 0)'
                : horizontal
                  ? `translate3d(${offset}px, 0, 0)`
                  : `translate3d(0, ${offset}px, 0)`,
          },
          {
            opacity: 1,
            transform: 'translate3d(0, 0, 0)',
          },
        ],
        {
          duration: loaded ? 240 : fromLogin ? 340 : qardMotion.page * 1000,
          easing: 'cubic-bezier(.25, .46, .45, .94)',
        },
      );
      arrival.onfinish = () => {
        firstArrival.current = false;
      };
    };
    // Keep observing: a later Suspense cycle can settle without a URL change.
    // The started flag keeps form edits from replaying the arrival.
    const observer = new MutationObserver((records) => {
      // Motion writes inline transforms every frame. Only route DOM changes or
      // Next's hidden Suspense containers can change the loading state.
      if (
        records.some(
          (record) =>
            record.type === 'childList' ||
            record.attributeName === 'hidden' ||
            (record.target instanceof HTMLElement &&
              (record.target.style.display === 'none' ||
                record.oldValue?.includes('display: none'))),
        )
      )
        reveal();
    });
    observer.observe(node, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['hidden', 'style'],
      attributeOldValue: true,
    });
    reveal();
    return () => {
      observer.disconnect();
      arrival?.cancel();
      departure?.cancel();
      overlay?.replaceChildren();
    };
  }, [path, reduced, authArrival]);

  return (
    <div className="workspace-stage" data-workspace-route={path}>
      <div className="workspace-content" ref={content}>
        {children}
      </div>
      <div
        className="workspace-outgoing-skeleton"
        ref={outgoing}
        aria-hidden="true"
        inert
      />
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

'use client';
import { useLayoutEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useReducedMotion } from 'motion/react';
import { WorkspaceSkeleton } from './WorkspaceSkeleton';

/** Keep the old surface in place until the streamed destination is ready. */
export function WorkspaceStage({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const reduced = useReducedMotion();
  const content = useRef<HTMLDivElement>(null);
  const snapshot = useRef<HTMLDivElement>(null);
  const pending = useRef<string | null>(null);
  const animations = useRef<Animation[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = () => {
    animations.current.forEach((animation) => animation.cancel());
    animations.current = [];
    snapshot.current?.replaceChildren();
    if (content.current) content.current.style.opacity = '';
    if (timer.current) clearTimeout(timer.current);
    pending.current = null;
  };

  useLayoutEffect(() => {
    const capture = (event: MouseEvent) => {
      if (
        event.button ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.defaultPrevented
      )
        return;
      const anchor = (event.target as Element).closest('a[href]');
      if (
        !(anchor instanceof HTMLAnchorElement) ||
        anchor.target ||
        anchor.hasAttribute('download')
      )
        return;
      const url = new URL(anchor.href);
      if (
        url.origin !== location.origin ||
        !url.pathname.startsWith('/dashboard') ||
        url.pathname === location.pathname
      )
        return;
      const node = content.current;
      const layer = snapshot.current;
      if (!node || !layer) return;
      // A repeated click always wins. Never queue a second visual transition.
      const interrupted =
        pending.current !== null || animations.current.length > 0;
      clear();
      if (
        reduced ||
        interrupted ||
        node.querySelector('.workspace-loading-reserve')
      )
        return;
      const copy = node.cloneNode(true) as HTMLElement;
      copy.removeAttribute('style');
      copy.className = 'workspace-snapshot-content';
      // This is a decorative, inert copy, never another interactive form.
      copy
        .querySelectorAll('[id]')
        .forEach((element) => element.removeAttribute('id'));
      copy
        .querySelectorAll('input, textarea, select, button, a')
        .forEach((element) => element.setAttribute('tabindex', '-1'));
      const bounds = node.getBoundingClientRect();
      Object.assign(layer.style, {
        top: `${bounds.top}px`,
        left: `${bounds.left}px`,
        width: `${bounds.width}px`,
      });
      layer.replaceChildren(copy);
      pending.current = url.pathname;
      // Render only one copy while waiting, including translucent shadows.
      node.style.opacity = '0';
      timer.current = setTimeout(clear, 10000);
    };
    document.addEventListener('click', capture, true);
    window.addEventListener('resize', clear);
    return () => {
      document.removeEventListener('click', capture, true);
      window.removeEventListener('resize', clear);
      clear();
    };
  }, [reduced]);

  useLayoutEffect(() => {
    const node = content.current;
    const layer = snapshot.current;
    if (!node || !layer) return;
    let completed = false;
    const reveal = () => {
      const loading = Array.from(
        node.querySelectorAll('.workspace-loading-reserve'),
      ).some((fallback) => fallback.getClientRects().length > 0);
      node.parentElement?.setAttribute('aria-busy', String(loading));
      if (pending.current !== path) return;
      if (loading) {
        if (node.style.opacity !== '0') node.style.opacity = '0';
        return;
      }
      if (completed) return;
      completed = true;
      observer.disconnect();
      if (timer.current) clearTimeout(timer.current);
      pending.current = null;
      node.style.opacity = '';
      const options = { duration: 200, easing: 'cubic-bezier(.22, 1, .36, 1)' };
      const outgoing = layer.animate([{ opacity: 1 }, { opacity: 0 }], options);
      const incoming = node.animate([{ opacity: 0 }, { opacity: 1 }], options);
      animations.current = [outgoing, incoming];
      outgoing.onfinish = () => {
        layer.replaceChildren();
        animations.current = [];
      };
    };
    const observer = new MutationObserver(reveal);
    observer.observe(node, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['hidden', 'style'],
    });
    reveal();
    return () => observer.disconnect();
  }, [path]);

  return (
    <div className="workspace-stage" data-workspace-route={path}>
      <div className="workspace-content" ref={content}>
        {children}
      </div>
      <div
        className="workspace-snapshot"
        ref={snapshot}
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

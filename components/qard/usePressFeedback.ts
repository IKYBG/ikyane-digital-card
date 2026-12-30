'use client';
import { useEffect } from 'react';
import { pushEase } from '@/lib/qard/motion';

const controls =
  'button, a[href], summary, [role="button"], [role="tab"], [role="switch"], [role="menuitem"]';
const excluded =
  ':disabled, [inert], [aria-disabled="true"], [draggable="true"], [role="slider"], .drag-handle, [data-card-control="slide"], [data-dragging="true"]';

type Press = {
  id: number | string;
  node: Element;
  x: number;
  y: number;
  animation: Animation;
  scale: number;
  opacity: number;
};

/** One owner for presses, including controls rendered through a portal.
 * Independent scale never replaces a slide, a tilt or the active tab transform. */
export function usePressFeedback(reduced: boolean | null) {
  useEffect(() => {
    if (reduced || !CSS.supports('scale', '0.98')) return;
    let active: Press | undefined;
    const running = new Map<Element, Animation>();
    function reset(node: Element) {
      running.get(node)?.cancel();
      running.delete(node);
    }
    function finish(cancelled = false) {
      const current = active;
      if (!current) return;
      active = undefined;
      const { animation, node, scale, opacity } = current;
      const release = () => {
        if (running.get(node) !== animation) return;
        const p = animation.effect?.getComputedTiming().progress ?? 1;
        reset(node);
        if (!node.isConnected || p === 0 || node.closest(excluded)) return;
        const recovery = node.animate(
          [
            {
              scale: String(1 + (scale - 1) * p),
              opacity: 1 + (opacity - 1) * p,
            },
            { offset: 1 },
          ],
          { duration: cancelled ? 115 : 260, easing: pushEase },
        );
        running.set(node, recovery);
        recovery.onfinish = () => {
          if (running.get(node) === recovery) running.delete(node);
        };
      };
      // A quick tap still shows the attack. Never delay the action itself.
      if (!cancelled && animation.playState === 'running') {
        void animation.finished.then(release, () => {});
      } else release();
    }
    function start(target: EventTarget | null, id: Press['id'], x = 0, y = 0) {
      if (!(target instanceof Element)) return;
      const control = target.closest(controls);
      if (!control || control.closest(excluded)) return;
      finish(true);
      const node = control.querySelector('.mobile-nav-icon') ?? control;
      const row = control.matches(
        '[data-friend-row], .account-actions > *, .card-menu-list > a, .contact-line-identity, .contact-line-options > button, .q-disclosure-trigger, summary',
      );
      const compact =
        node !== control ||
        control.matches(
          '.card-round, .card-camera, .card-pencil, [role="tab"], .contact-line-tool, .qstyle-choice, .link-platform-tile, button[aria-label]:not(.button)',
        );
      const avatar = control.matches(
        '.card-home header .card-round:first-child',
      );
      const scale = avatar ? 1.12 : row ? 0.988 : compact ? 0.925 : 0.972;
      const opacity = avatar || row ? 1 : compact ? 0.86 : 0.93;
      // Retarget a second press from the painted pose, not from rest.
      const last = running.get(node);
      const from = last ? getComputedStyle(node) : undefined;
      const first = from
        ? { scale: from.scale, opacity: from.opacity }
        : { offset: 0 };
      reset(node);
      const animation = node.animate(
        [first, { scale: String(scale), opacity: String(opacity) }],
        {
          duration: 83,
          fill: 'forwards',
          easing: 'cubic-bezier(.2,.62,.33,1)',
        },
      );
      running.set(node, animation);
      active = { id, node, animation, x, y, scale, opacity };
    }
    const down = (e: PointerEvent) => {
      if (!e.isPrimary || e.button) return;
      start(e.target, e.pointerId, e.clientX, e.clientY);
    };
    const move = (e: PointerEvent) => {
      if (
        active?.id === e.pointerId &&
        Math.hypot(active.x - e.clientX, active.y - e.clientY) > 9
      )
        finish(true);
    };
    const up = (e: PointerEvent) => {
      if (active?.id === e.pointerId) finish(e.type === 'pointercancel');
    };
    const keyDown = (e: KeyboardEvent) => {
      if (
        e.repeat ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        (e.key !== 'Enter' && e.key !== ' ')
      )
        return;
      if (
        e.key === ' ' &&
        e.target instanceof Element &&
        e.target.closest('a[href]')
      )
        return;
      start(e.target, e.key);
    };
    const keyUp = (e: KeyboardEvent) => {
      if (active?.id === e.key) finish();
    };
    const cancel = () => {
      active = undefined;
      running.forEach((animation) => animation.cancel());
      running.clear();
    };
    const abort = new AbortController();
    const options = { capture: true, passive: true, signal: abort.signal };
    window.addEventListener('pointerdown', down, options);
    window.addEventListener('pointermove', move, options);
    window.addEventListener('pointerup', up, options);
    window.addEventListener('pointercancel', up, options);
    window.addEventListener('keydown', keyDown, options);
    window.addEventListener('keyup', keyUp, options);
    window.addEventListener('blur', cancel, { signal: abort.signal });
    document.addEventListener('visibilitychange', cancel, options);
    return () => {
      abort.abort();
      cancel();
    };
  }, [reduced]);
}

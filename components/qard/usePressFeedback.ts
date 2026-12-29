'use client';
import { useEffect } from 'react';

/** One feedback layer for native controls, including portalled dialogs.
 * Never capture the pointer: scroll, drag, and native clicks retain priority. */
export function usePressFeedback(reduced: boolean | null) {
  useEffect(() => {
    if (reduced || !CSS.supports('scale', '0.98')) return;
    let press: { pointer: number; animation: Animation } | undefined;
    function release(event?: PointerEvent) {
      if (!press || (event && event.pointerId !== press.pointer)) return;
      const { animation } = press;
      press = undefined;
      // Reverse from the current frame, even on a tap shorter than the attack.
      animation.reverse();
      animation.updatePlaybackRate(-0.55);
      animation.onfinish = () => animation.cancel();
    }
    function start(event: PointerEvent) {
      if (
        !event.isPrimary ||
        event.button ||
        !(event.target instanceof Element)
      )
        return;
      release();
      const control = event.target.closest('button, a[href], summary');
      if (
        !control ||
        control.closest(
          ':disabled, [inert], [aria-disabled="true"], [draggable="true"], [role="slider"], .drag-handle, .contact-line-identity, [data-card-control="slide"]',
        )
      )
        return;
      const target = control.querySelector('.mobile-nav-icon') ?? control;
      const value =
        target !== control
          ? '0.93'
          : control.matches('[role="tab"], .qstyle-choice, .contact-line-tool')
            ? '0.96'
            : '0.982';
      press = {
        pointer: event.pointerId,
        animation: target.animate([{ scale: '1' }, { scale: value }], {
          duration: 96,
          fill: 'forwards',
          easing: 'cubic-bezier(.2,.7,.3,1)',
        }),
      };
    }
    function cancel() {
      press?.animation.cancel();
      press = undefined;
    }
    window.addEventListener('pointerdown', start, true);
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
    window.addEventListener('blur', cancel);
    return () => {
      cancel();
      window.removeEventListener('pointerdown', start, true);
      window.removeEventListener('pointerup', release, true);
      window.removeEventListener('pointercancel', release, true);
      window.removeEventListener('blur', cancel);
    };
  }, [reduced]);
}

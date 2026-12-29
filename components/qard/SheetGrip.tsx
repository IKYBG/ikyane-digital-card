'use client';
import { haptic } from '@/lib/qard/haptics';
import { useLayoutEffect, useRef, type PointerEvent } from 'react';
import { atScrollStart, bindSwipe, completesSwipe } from '@/lib/qard/swipe';

export function dismissSheet(
  distance: number,
  height: number,
  elapsed: number,
) {
  return completesSwipe(distance, height, distance / Math.max(1, elapsed));
}

function pull(panel: HTMLElement, close: () => void) {
  const height = panel.offsetHeight;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const matrix = getComputedStyle(panel).transform;
  // Touching a sheet as it settles should pick up its current position.
  const start = matrix === 'none' ? 0 : new DOMMatrixReadOnly(matrix).m42;
  const dialog = panel.closest('dialog');
  return {
    move(distance: number) {
      if (reduced) return;
      const offset = Math.min(height + 24, Math.max(0, start + distance));
      panel.dataset.tracking = 'true';
      panel.style.transform = `translate3d(0,${offset}px,0)`;
      dialog?.style.setProperty(
        '--veil-strength',
        String(Math.max(0, 1 - offset / height)),
      );
    },
    end(distance: number, speed: number, cancelled: boolean) {
      const dismiss = !cancelled && completesSwipe(distance, height, speed);
      if (dismiss) {
        haptic('soft');
        close();
      }
      delete panel.dataset.tracking;
      panel.style.removeProperty('transform');
      if (!dismiss || !dialog?.hasAttribute('data-closing')) {
        // React may commit an exit on the next frame. Keep the current veil
        // strength while exiting, otherwise restore it on cancelled pulls.
        requestAnimationFrame(() => {
          if (!dialog?.hasAttribute('data-closing'))
            dialog?.style.removeProperty('--veil-strength');
        });
      }
    },
  };
}

export function SheetGrip({
  className,
  onClose,
  disabled = false,
}: {
  className: string;
  onClose: () => void;
  disabled?: boolean;
}) {
  const grip = useRef<HTMLSpanElement>(null);
  const close = useRef(onClose);
  const mouse = useRef<{
    y: number;
    time: number;
    drag: ReturnType<typeof pull>;
  } | null>(null);
  useLayoutEffect(() => {
    close.current = onClose;
  }, [onClose]);
  useLayoutEffect(() => {
    const panel = grip.current?.closest<HTMLElement>('.q-dialog-content');
    if (!panel || disabled) return;
    const unbind = bindSwipe(panel, 'down', (target) => {
      if (!atScrollStart(target, panel)) return null;
      return () => pull(panel, () => close.current());
    });
    return () => {
      unbind();
      mouse.current?.drag.end(0, 0, true);
      mouse.current = null;
    };
  }, [disabled]);
  // Mouse/pen can still pull the handle. Touch is owned once by the sheet.
  function start(event: PointerEvent<HTMLSpanElement>) {
    if (
      event.pointerType === 'touch' ||
      disabled ||
      !event.isPrimary ||
      event.button
    )
      return;
    const panel = event.currentTarget.closest<HTMLElement>('.q-dialog-content');
    if (!panel) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    mouse.current = {
      y: event.clientY,
      time: event.timeStamp,
      drag: pull(panel, () => close.current()),
    };
  }
  function end(event: PointerEvent<HTMLSpanElement>) {
    const active = mouse.current;
    if (!active) return;
    mouse.current = null;
    const dy = event.clientY - active.y;
    active.drag.end(
      dy,
      dy / Math.max(1, event.timeStamp - active.time),
      event.type !== 'pointerup' || disabled,
    );
  }
  return (
    <span
      aria-hidden="true"
      ref={grip}
      className={className}
      data-sheet-grip=""
      onPointerDown={start}
      onPointerMove={(event) => {
        const active = mouse.current;
        if (active) active.drag.move(event.clientY - active.y);
      }}
      onPointerUp={end}
      onLostPointerCapture={end}
      onPointerCancel={end}
    />
  );
}

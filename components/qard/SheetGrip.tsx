'use client';
import { useRef, type PointerEvent } from 'react';

type Drag = {
  id: number;
  panel: HTMLElement;
  y: number;
  start: number;
  height: number;
  offset: number;
  reduced: boolean;
};

export function dismissSheet(
  distance: number,
  height: number,
  elapsed: number,
) {
  return (
    distance >= Math.min(140, height * 0.32) ||
    (distance >= 46 && distance / Math.max(1, elapsed) > 0.72)
  );
}

/** Only the handle owns this gesture. The scroll view, inputs and close
 * button remain native even at the upper scroll boundary. */
export function SheetGrip({
  className,
  onClose,
  disabled = false,
}: {
  className: string;
  onClose: () => void;
  disabled?: boolean;
}) {
  const grip = useRef<Drag | null>(null);
  const start = (event: PointerEvent<HTMLSpanElement>) => {
    if (disabled || !event.isPrimary || event.button || grip.current) return;
    const panel = event.currentTarget.closest<HTMLElement>('.q-dialog-content');
    if (!panel) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const matrix = getComputedStyle(panel).transform;
    const offset = matrix === 'none' ? 0 : new DOMMatrixReadOnly(matrix).m42;
    grip.current = {
      id: event.pointerId,
      panel,
      y: event.clientY,
      start: event.timeStamp,
      height: panel.offsetHeight,
      offset,
      reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    };
  };
  const move = (event: PointerEvent<HTMLSpanElement>) => {
    const active = grip.current;
    if (!active || active.id !== event.pointerId || active.reduced) return;
    const distance = event.clientY - active.y + active.offset;
    const offset = distance > 0 ? distance : Math.max(-10, distance * 0.12);
    active.panel.dataset.tracking = 'true';
    active.panel.style.transform = `translate3d(0,${offset}px,0)`;
  };
  const end = (event: PointerEvent<HTMLSpanElement>) => {
    const active = grip.current;
    if (!active || active.id !== event.pointerId) return;
    grip.current = null;
    delete active.panel.dataset.tracking;
    active.panel.style.removeProperty('transform');
    if (
      !disabled &&
      event.type === 'pointerup' &&
      dismissSheet(
        event.clientY - active.y,
        active.height,
        event.timeStamp - active.start,
      )
    )
      onClose();
  };
  return (
    <span
      aria-hidden="true"
      className={className}
      data-sheet-grip=""
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onLostPointerCapture={end}
      onPointerCancel={end}
    />
  );
}

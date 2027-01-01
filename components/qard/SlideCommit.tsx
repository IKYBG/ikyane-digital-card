'use client';
/* oxlint-disable jsx-a11y/prefer-tag-over-role -- custom pointer-captured slider with native button alternative, modelled on supplied SlideCommit */

// Adapted from the supplied React Bits SlideCommit: responsive travel and a
// spring-returning capsule. Qard uses its existing turn, without payment states.
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type KeyboardEvent,
} from 'react';
import {
  animate,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from 'motion/react';
import { qardMotion } from '@/lib/qard/motion';
import * as motion from 'motion/react-m';
import { ArrowRight, ChevronsRight } from 'lucide-react';
import { slideProgress } from '@/lib/qard/card-interaction';
import styles from './SlideCommit.module.css';

export function SlideCommit({
  label,
  onConfirm,
  tabIndex = 0,
  reverse = false,
  gestureLabel,
}: {
  label: string;
  onConfirm: (source: 'slider' | 'button') => void | Promise<void>;
  tabIndex?: number;
  reverse?: boolean;
  gestureLabel?: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLDivElement>(null);
  const grip = useRef<{
    id: number;
    x: number;
    y: number;
    travel: number;
    ratio: number;
    reach: number;
    start: number;
    peak: number;
    moved: boolean;
    horizontal: boolean;
  } | null>(null);
  const blockClick = useRef(false);
  const busyRef = useRef(false);
  const mounted = useRef(true);
  const [busy, setBusy] = useState(false);
  const reduce = useReducedMotion();
  const x = useMotionValue(0);
  const progress = useMotionValue(0);
  const travel = useRef(1);
  const opacity = useTransform(progress, [0, 0.7], [1, 0]);
  const animation = useRef<ReturnType<typeof animate> | null>(null);
  useMotionValueEvent(x, 'change', (value) => {
    progress.set(slideProgress(value, travel.current));
  });
  useMotionValueEvent(progress, 'change', (value) => {
    thumb.current?.setAttribute(
      'aria-valuenow',
      String(Math.round(value * 100)),
    );
  });
  const home = () => {
    animation.current?.stop();
    animation.current = animate(
      x,
      0,
      reduce ? { duration: 0 } : qardMotion.spring,
    );
  };
  useEffect(() => {
    mounted.current = true;
    const node = track.current;
    // The initial ResizeObserver delivery and iOS safe-area changes may
    // arrive after pointerdown. The grip owns its measurements until release.
    const observer = new ResizeObserver(() => {
      if (grip.current || busyRef.current) return;
      grip.current = null;
      animation.current?.stop();
      x.set(0);
      progress.set(0);
    });
    if (node) observer.observe(node);
    return () => {
      mounted.current = false;
      observer.disconnect();
      animation.current?.stop();
    };
  }, [x, progress]);
  const confirm = async (source: 'slider' | 'button') => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await onConfirm(source);
    } finally {
      busyRef.current = false;
      if (mounted.current) {
        setBusy(false);
        home();
      }
    }
  };
  const measure = () => {
    travel.current = Math.max(
      1,
      (track.current?.clientWidth ?? 0) - (thumb.current?.offsetWidth ?? 0) - 8,
    );
    return travel.current;
  };
  const cancel = (event?: PointerEvent<HTMLElement>) => {
    if (
      !grip.current ||
      (event &&
        (event.pointerId !== grip.current.id ||
          event.target !== event.currentTarget))
    )
      return;
    grip.current = null;
    blockClick.current = true;
    home();
  };
  const down = (event: PointerEvent<HTMLElement>) => {
    event.stopPropagation();
    if (
      busyRef.current ||
      grip.current ||
      !event.isPrimary ||
      event.button !== 0
    )
      return;
    animation.current?.stop();
    blockClick.current = false;
    const rect = track.current!.getBoundingClientRect();
    const length = measure();
    const ratio = track.current!.clientWidth / Math.max(1, rect.width);
    // When the gesture starts over the text, use the remaining reachable
    // distance instead of making the thumb travel past the screen edge.
    const reach =
      event.currentTarget === thumb.current || !Number.isFinite(rect.right)
        ? length
        : Math.min(
            length,
            Math.max(
              80,
              (reverse
                ? event.clientX - rect.left
                : rect.right - event.clientX) *
                ratio -
                16,
            ),
          );
    grip.current = {
      id: event.pointerId,
      x:
        (reverse ? -event.clientX : event.clientX) -
        (progress.get() * reach) / ratio,
      y: event.clientY,
      travel: length,
      ratio,
      reach,
      start: event.timeStamp,
      peak: 0,
      moved: false,
      horizontal: false,
    };
    if (event.pointerType !== 'touch')
      event.currentTarget.focus({ preventScroll: true });
    // Safari can transfer implicit capture from an SVG child to the grip.
    if (event.currentTarget.isConnected !== false)
      event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent<HTMLElement>) => {
    event.stopPropagation();
    const active = grip.current;
    if (!active || active.id !== event.pointerId) return;
    const distance =
      ((reverse ? -event.clientX : event.clientX) - active.x) * active.ratio;
    const vertical = Math.abs(event.clientY - active.y) * active.ratio;
    if (Math.abs(distance) > 7 || vertical > 7) active.moved = true;
    if (distance > 10 && distance > vertical * 1.2) active.horizontal = true;
    if (
      !active.horizontal &&
      vertical > 16 &&
      vertical > Math.abs(distance) * 1.45
    ) {
      cancel();
      return;
    }
    const value = slideProgress(distance, active.reach);
    active.peak = Math.max(active.peak, value);
    x.set(value * active.travel);
    progress.set(value);
  };
  const up = (event: PointerEvent<HTMLElement>) => {
    // Sample the final position, including vertical cancellation, even
    // when the browser coalesced the last pointer movements.
    move(event);
    const active = grip.current;
    if (!active || active.id !== event.pointerId) return;
    grip.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    blockClick.current = active.moved;
    if (!active.moved) {
      if (event.currentTarget === thumb.current) void confirm('button');
      return;
    }
    const value = progress.get();
    const swift =
      event.timeStamp - active.start < 300 && value * active.reach >= 55;
    const reversed = active.peak - value > 0.16;
    if (!reversed && (value >= 0.64 || (swift && value >= 0.36))) {
      animation.current = animate(x, active.travel, {
        duration: reduce ? 0 : qardMotion.fast,
        ease: qardMotion.ease,
      });
      void confirm('slider');
    } else home();
  };
  const key = (event: KeyboardEvent<HTMLDivElement>) => {
    if (
      ![
        'Enter',
        ' ',
        'End',
        'Home',
        'Escape',
        'ArrowRight',
        'ArrowLeft',
        'ArrowUp',
        'ArrowDown',
      ].includes(event.key)
    )
      return;
    event.preventDefault();
    event.stopPropagation();
    if (busyRef.current || event.repeat) return;
    grip.current = null;
    if (['Enter', ' ', 'End'].includes(event.key)) {
      void confirm('button');
      return;
    }
    if (['Home', 'Escape'].includes(event.key)) {
      home();
      return;
    }
    const value = Math.max(
      0,
      Math.min(
        1,
        progress.get() +
          ([reverse ? 'ArrowLeft' : 'ArrowRight', 'ArrowUp'].includes(event.key)
            ? 0.1
            : -0.1),
      ),
    );
    x.set(value * measure());
    progress.set(value);
    if (value >= 0.99) void confirm('slider');
  };
  return (
    <div
      ref={track}
      className={styles.track}
      data-card-control="slide"
      data-reverse={reverse || undefined}
      data-busy={busy || undefined}
    >
      <button
        className={styles.action}
        type="button"
        tabIndex={tabIndex}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
        onClick={(event) => {
          if (blockClick.current && event?.detail !== 0) return;
          void confirm('button');
        }}
        disabled={busy}
      >
        <motion.span style={{ opacity }}>{label}</motion.span>
        <ChevronsRight aria-hidden="true" />
      </button>
      <motion.span
        className={styles.fill}
        style={{ scaleX: progress }}
        aria-hidden="true"
      />
      {/* A separate slider preserves native click/keyboard activation of the label. */}
      <motion.div
        ref={thumb}
        role="slider"
        tabIndex={busy ? -1 : tabIndex}
        aria-label={
          gestureLabel ?? `${label} — glisser pour retourner la carte`
        }
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={0}
        aria-disabled={busy}
        className={styles.thumb}
        style={{ x }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
        onKeyDown={key}
      >
        <ArrowRight aria-hidden="true" />
      </motion.div>
    </div>
  );
}

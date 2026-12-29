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
import * as motion from 'motion/react-m';
import { ArrowRight, ChevronsRight } from 'lucide-react';
import { slideProgress } from '@/lib/qard/card-interaction';
import styles from './SlideCommit.module.css';

export function SlideCommit({
  label,
  onConfirm,
  tabIndex = 0,
}: {
  label: string;
  onConfirm: (source: 'slider' | 'button') => void | Promise<void>;
  tabIndex?: number;
}) {
  const track = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLDivElement>(null);
  const grip = useRef<{
    id: number;
    x: number;
    y: number;
    travel: number;
    ratio: number;
  } | null>(null);
  const busyRef = useRef(false);
  const mounted = useRef(true);
  const [busy, setBusy] = useState(false);
  const reduce = useReducedMotion();
  const x = useMotionValue(0);
  const progress = useMotionValue(0);
  const travel = useRef(1);
  const opacity = useTransform(progress, [0, 0.7], [1, 0]);
  const fill = useTransform(progress, (value) => `${value * 100}%`);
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
      reduce
        ? { duration: 0 }
        : { type: 'spring', stiffness: 440, damping: 32 },
    );
  };
  useEffect(() => {
    mounted.current = true;
    const node = track.current;
    const observer = new ResizeObserver(() => {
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
  const cancel = () => {
    if (!grip.current) return;
    grip.current = null;
    home();
  };
  const down = (event: PointerEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (
      busyRef.current ||
      grip.current ||
      !event.isPrimary ||
      event.button !== 0
    )
      return;
    animation.current?.stop();
    const rect = track.current!.getBoundingClientRect();
    grip.current = {
      id: event.pointerId,
      x: event.clientX - (x.get() * rect.width) / track.current!.clientWidth,
      y: event.clientY,
      travel: measure(),
      ratio: track.current!.clientWidth / Math.max(1, rect.width),
    };
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    event.stopPropagation();
    const active = grip.current;
    if (!active || active.id !== event.pointerId) return;
    const distance = (event.clientX - active.x) * active.ratio;
    if (
      Math.abs(event.clientY - active.y) > 12 &&
      Math.abs(event.clientY - active.y) > Math.abs(distance) * 1.4
    ) {
      cancel();
      return;
    }
    const value = slideProgress(distance, active.travel);
    x.set(value * active.travel);
    progress.set(value);
  };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    // Sample the final position, including vertical cancellation, even
    // when the browser coalesced the last pointer movements.
    move(event);
    const active = grip.current;
    if (!active || active.id !== event.pointerId) return;
    grip.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    if (progress.get() >= 0.9) {
      x.set(active.travel);
      progress.set(1);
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
          (['ArrowRight', 'ArrowUp'].includes(event.key) ? 0.1 : -0.1),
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
      data-busy={busy || undefined}
    >
      <button
        className={styles.action}
        type="button"
        tabIndex={tabIndex}
        onClick={() => {
          void confirm('button');
        }}
        disabled={busy}
      >
        <motion.span style={{ opacity }}>{label}</motion.span>
        <ChevronsRight aria-hidden="true" />
      </button>
      <motion.span
        className={styles.fill}
        style={{ width: fill }}
        aria-hidden="true"
      />
      {/* A separate slider preserves native click/keyboard activation of the label. */}
      <motion.div
        ref={thumb}
        role="slider"
        tabIndex={busy ? -1 : tabIndex}
        aria-label={`${label} — glisser pour retourner la carte`}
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

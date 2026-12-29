'use client';
import {
  memo,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { useReducedMotion } from 'motion/react';
import { ornamentId } from '@/lib/qard/ornaments';
import {
  cachedTrace,
  loadTrace,
  type OrnamentTrace,
} from '@/lib/qard/ornament-traces';
import styles from './CardOrnament.module.css';

import { ornamentGestures } from '@/lib/qard/ornament-motion';

import { OrnamentGeometry } from './OrnamentGeometry';

export const CardOrnament = memo(function CardOrnament({
  motif,
  still = false,
  bannerDepth = 180,
  thumbnail = false,
}: {
  motif?: string;
  still?: boolean;
  bannerDepth?: number;
  thumbnail?: boolean;
}) {
  const id = useId().replace(/:/g, '');
  const reduced = useReducedMotion();
  const frame = useRef<SVGSVGElement>(null);
  const [visible, setVisible] = useState(false);
  const kind = ornamentId(motif);
  const [trace, setTrace] = useState<{
    kind: string;
    data: OrnamentTrace;
  } | null>(null);
  useEffect(() => {
    if (kind === 'none') return;
    if (!thumbnail && cachedTrace(kind)) return;
    let active = true;
    let waiting: number | undefined;
    const load = () => {
      void loadTrace(kind)
        .then((data) => {
          if (active) setTrace({ kind, data });
        })
        .catch(() => {});
    };
    // The style gallery used to mount all twelve detailed SVG paths during
    // the route slide. Load near-visible thumbnails only; full cards retain
    // their eager path so their flip/open behaviour is unchanged.
    let observer: IntersectionObserver | undefined;
    if (
      thumbnail &&
      frame.current &&
      typeof IntersectionObserver !== 'undefined'
    ) {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return;
          observer?.disconnect();
          // Off-screen samples must not compete with the main card during the push.
          if (
            frame.current?.closest?.('[data-section-sliding]') &&
            entry.boundingClientRect.top > innerHeight
          )
            waiting = window.setTimeout(load, 360);
          else load();
        },
        { rootMargin: '200px 0px' },
      );
      observer.observe(frame.current);
    } else load();
    return () => {
      if (waiting !== undefined) window.clearTimeout(waiting);
      active = false;
      observer?.disconnect();
    };
  }, [kind, thumbnail]);
  const data =
    kind === 'none'
      ? null
      : trace?.kind === kind
        ? trace.data
        : thumbnail
          ? null
          : cachedTrace(kind);
  useEffect(() => {
    const node = frame.current;
    if (!node || !data || still || reduced) return;
    let intersects = false;
    const update = () => setVisible(intersects && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      intersects = entry.isIntersecting;
      update();
    });
    observer.observe(node);
    document.addEventListener('visibilitychange', update);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, [data, still, reduced]);
  const moving = visible && !reduced && !still;
  const gesture = kind === 'none' ? null : ornamentGestures[kind];
  if (kind === 'none') return null;
  // Keep the empty SVG's bounds available to IntersectionObserver. Its host
  // already reserves the exact card size, so no layout shift on arrival.
  if (!data || !gesture)
    return thumbnail ? (
      <svg
        ref={frame}
        className={styles.frame}
        aria-hidden="true"
        focusable="false"
        data-motion="still"
        data-thumbnail="true"
      />
    ) : null;
  return (
    <svg
      ref={frame}
      className={styles.frame}
      style={
        {
          '--ornament-period': `${gesture.period}s`,
          '--ornament-pivot': gesture.pivot,
          '--ornament-drift-x': gesture.drift.split(' ')[0],
          '--ornament-drift-y': gesture.drift.split(' ')[1],
        } as CSSProperties
      }
      viewBox="0 0 360 520"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
      data-ornament={kind}
      data-banner-depth={bannerDepth}
      data-motion={moving ? 'living' : 'still'}
      data-animation-enabled={!still && !reduced && !thumbnail}
      data-thumbnail={thumbnail || undefined}
    >
      <OrnamentGeometry
        id={id}
        outline={data.outline}
        bannerDepth={bannerDepth}
        thumbnail={thumbnail}
      />
    </svg>
  );
});

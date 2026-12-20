'use client';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { ornamentId } from '@/lib/qard/ornaments';
import {
  cachedTrace,
  loadTrace,
  type OrnamentTrace,
} from '@/lib/qard/ornament-traces';
import styles from './CardOrnament.module.css';

import { bendContour, ornamentGestures } from '@/lib/qard/ornament-motion';

// The reference's shadow bands are shading, not opaque cut-outs. Let the
// banner show through them while keeping the fine luminous ridges crisp.
const layerOpacity = [0.64, 0.82, 0.92, 0.97, 1, 1];

export function CardOrnament({
  motif,
  still = false,
}: {
  motif?: string;
  still?: boolean;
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
    let active = true;
    void loadTrace(kind)
      .then((data) => {
        if (active) setTrace({ kind, data });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [kind]);
  const data =
    kind === 'none'
      ? null
      : trace?.kind === kind
        ? trace.data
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
  const contours = useMemo(() => {
    if (!data || !gesture || !moving) return null;
    return data.layers.map((path) =>
      [
        path,
        bendContour(path, gesture.amplitude, gesture.phase),
        path,
        bendContour(path, -gesture.amplitude, gesture.phase),
        path,
      ].join(';'),
    );
  }, [data, gesture, moving]);
  if (!data || !gesture) return null;
  return (
    <svg
      ref={frame}
      className={styles.frame}
      viewBox="0 0 360 520"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
      data-ornament={kind}
      data-motion={moving ? 'living' : 'still'}
    >
      <defs>
        <linearGradient
          id={`${id}-glint`}
          x1="0"
          y1="0"
          x2="360"
          y2="520"
          gradientUnits="userSpaceOnUse"
          spreadMethod="reflect"
        >
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".2" stopColor="var(--ornament-2)" stopOpacity="0" />
          <stop offset=".5" stopColor="var(--ornament-5)" stopOpacity=".16" />
          <stop offset=".8" stopColor="var(--ornament-2)" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
          {moving && (
            <animateTransform
              attributeName="gradientTransform"
              type="translate"
              values={`0 0;${gesture.travel};0 0`}
              dur={`${gesture.period + 6}s`}
              repeatCount="indefinite"
              calcMode="spline"
              keyTimes="0;.5;1"
              keySplines=".4 0 .6 1;.4 0 .6 1"
            />
          )}
        </linearGradient>
        {data.layers.map((path, i) => (
          <path key={i} id={`${id}-shape-${i}`} d={path} fillRule="evenodd">
            {contours && (
              <animate
                attributeName="d"
                values={contours[i]}
                dur={`${gesture.period}s`}
                repeatCount="indefinite"
                calcMode="spline"
                keyTimes="0;.25;.5;.75;1"
                keySplines=".4 0 .6 1;.4 0 .6 1;.4 0 .6 1;.4 0 .6 1"
              />
            )}
          </path>
        ))}
      </defs>
      <g>
        {data.layers.map((_, i) => (
          <use
            key={i}
            href={`#${id}-shape-${i}`}
            fill={`var(--ornament-${i})`}
            opacity={layerOpacity[i]}
          />
        ))}
        {moving && <use href={`#${id}-shape-0`} fill={`url(#${id}-glint)`} />}
      </g>
    </svg>
  );
}

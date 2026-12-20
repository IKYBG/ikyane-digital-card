'use client';
import { useEffect, useId, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { ornamentId } from '@/lib/qard/ornaments';
import {
  cachedTrace,
  loadTrace,
  type OrnamentTrace,
} from '@/lib/qard/ornament-traces';
import styles from './CardOrnament.module.css';

export function CardOrnament({
  motif,
  still = false,
}: {
  motif?: string;
  still?: boolean;
}) {
  const id = useId().replace(/:/g, '');
  const reduced = useReducedMotion();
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
  if (kind === 'none') return null;
  const data = trace?.kind === kind ? trace.data : cachedTrace(kind);
  if (!data) return null;
  return (
    <svg
      className={styles.frame}
      viewBox="0 0 360 520"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
      data-ornament={kind}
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
          <stop offset=".35" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".16" />
          <stop offset=".65" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
          {!reduced && !still && (
            <animateTransform
              attributeName="gradientTransform"
              type="translate"
              values="-120 -170;120 170;-120 -170"
              dur="18s"
              repeatCount="indefinite"
              calcMode="spline"
              keyTimes="0;.5;1"
              keySplines=".4 0 .6 1;.4 0 .6 1"
            />
          )}
        </linearGradient>
        <path id={`${id}-shape`} d={data.layers[0]} fillRule="evenodd" />
      </defs>
      {data.layers.map((path, i) => (
        <path
          key={i}
          d={path}
          fill={`var(--ornament-${i})`}
          fillRule="evenodd"
        />
      ))}
      {!reduced && !still && (
        <use href={`#${id}-shape`} fill={`url(#${id}-glint)`} />
      )}
    </svg>
  );
}

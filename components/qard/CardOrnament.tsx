'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { ornamentId } from '@/lib/qard/ornaments';
import {
  cachedTrace,
  loadTrace,
  type OrnamentTrace,
} from '@/lib/qard/ornament-traces';
import styles from './CardOrnament.module.css';

// Small, local bends preserve the traced silhouette. Ribbons breathe more
// freely; stars and branching frames keep their points almost anchored.
const gestures = {
  flame: { bend: 3.2, period: 11, frequency: '.009 .018', travel: '70 150' },
  aster: { bend: 1.1, period: 15, frequency: '.012 .008', travel: '100 30' },
  spark: { bend: 1.4, period: 13, frequency: '.008 .015', travel: '30 140' },
  stellar: { bend: 1, period: 16, frequency: '.01 .008', travel: '110 40' },
  silk: { bend: 2.8, period: 14, frequency: '.007 .014', travel: '100 100' },
  lace: { bend: 1.5, period: 17, frequency: '.014 .009', travel: '90 45' },
  branch: { bend: 1.8, period: 16, frequency: '.008 .012', travel: '25 150' },
  scroll: { bend: 2.2, period: 15, frequency: '.012 .009', travel: '110 70' },
  orbit: { bend: 2, period: 18, frequency: '.007 .009', travel: '120 90' },
  ribbon: { bend: 3, period: 13, frequency: '.008 .016', travel: '60 140' },
  roots: { bend: 1.7, period: 17, frequency: '.009 .012', travel: '20 150' },
  weave: { bend: 2.1, period: 16, frequency: '.012 .01', travel: '100 80' },
};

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
  if (kind === 'none') return null;
  if (!data) return null;
  const moving = visible && !reduced && !still;
  const gesture = gestures[kind];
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
        {moving && (
          <filter
            id={`${id}-bend`}
            x="-12%"
            y="-12%"
            width="124%"
            height="124%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency={gesture.frequency}
              numOctaves="1"
              seed="7"
              result="flow"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="flow"
              scale="0"
              xChannelSelector="R"
              yChannelSelector="G"
            >
              <animate
                attributeName="scale"
                values={`0;${gesture.bend};0;${-gesture.bend};0`}
                dur={`${gesture.period}s`}
                repeatCount="indefinite"
                calcMode="spline"
                keyTimes="0;.25;.5;.75;1"
                keySplines=".4 0 .6 1;.4 0 .6 1;.4 0 .6 1;.4 0 .6 1"
              />
            </feDisplacementMap>
          </filter>
        )}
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
          <stop offset=".5" stopColor="var(--ornament-5)" stopOpacity=".28" />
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
        <path id={`${id}-shape`} d={data.layers[0]} fillRule="evenodd" />
      </defs>
      <g filter={moving ? `url(#${id}-bend)` : undefined}>
        {data.layers.map((path, i) => (
          <path
            key={i}
            d={path}
            fill={`var(--ornament-${i})`}
            fillRule="evenodd"
          />
        ))}
        {moving && <use href={`#${id}-shape`} fill={`url(#${id}-glint)`} />}
      </g>
    </svg>
  );
}

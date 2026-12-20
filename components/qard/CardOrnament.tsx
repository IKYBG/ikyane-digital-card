'use client';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type SVGProps,
} from 'react';
import { useReducedMotion } from 'motion/react';
import { ornamentId } from '@/lib/qard/ornaments';
import {
  cachedTrace,
  loadTrace,
  type OrnamentTrace,
} from '@/lib/qard/ornament-traces';
import styles from './CardOrnament.module.css';

import { bendContour, ornamentGestures } from '@/lib/qard/ornament-motion';

/** A subpixel lip gives even the finest filaments room for a lit and shaded side. */
function MetalSurface({ fill, ...props }: SVGProps<SVGUseElement>) {
  return (
    <use
      fill={fill}
      stroke={fill}
      strokeWidth=".5"
      strokeLinejoin="round"
      {...props}
    />
  );
}

export function CardOrnament({
  motif,
  still = false,
  bannerDepth = 180,
}: {
  motif?: string;
  still?: boolean;
  bannerDepth?: number;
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
    const path = data.outline;
    return [
      path,
      bendContour(path, gesture.amplitude, gesture.phase),
      path,
      bendContour(path, -gesture.amplitude, gesture.phase),
      path,
    ].join(';');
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
        {/* Every layer shares one animated silhouette, so the bevel cannot drift
            away from the contour during motion or the card flip. */}
        <path id={`${id}-contour`} d={data.outline} fillRule="evenodd">
          {contours && (
            <animate
              attributeName="d"
              values={contours}
              dur={`${gesture.period}s`}
              repeatCount="indefinite"
              calcMode="spline"
              keyTimes="0;.25;.5;.75;1"
              keySplines=".4 0 .6 1;.4 0 .6 1;.4 0 .6 1;.4 0 .6 1"
            />
          )}
        </path>
        {/* Offset differences describe the two sides of a shallow polished bevel.
            These are vector masks, not a blurred/raster displacement filter. */}
        {[
          { name: 'light-shoulder', x: 0.6, y: 0.75 },
          { name: 'light-edge', x: 0.22, y: 0.28 },
          { name: 'dark-shoulder', x: -0.65, y: -0.8 },
          { name: 'dark-edge', x: -0.24, y: -0.3 },
        ].map(({ name, x, y }) => (
          <mask
            key={name}
            id={`${id}-${name}`}
            maskUnits="userSpaceOnUse"
            x="-36"
            y="-52"
            width="432"
            height="624"
            style={{ maskType: 'luminance' }}
          >
            <MetalSurface href={`#${id}-contour`} fill="#fff" />
            <MetalSurface
              href={`#${id}-contour`}
              fill="#000"
              transform={`translate(${x} ${y})`}
            />
          </mask>
        ))}
        {/* Keep the frame outside the photo crisp; soften only its inner filaments. */}
        <linearGradient id={`${id}-photo-sides`}>
          <stop offset="0" stopColor="#fff" />
          <stop offset=".025" stopColor="#ddd" />
          <stop offset=".07" stopColor="#666" />
          <stop offset=".93" stopColor="#666" />
          <stop offset=".975" stopColor="#ddd" />
          <stop offset="1" stopColor="#fff" />
        </linearGradient>
        <linearGradient id={`${id}-photo-ends`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" />
          <stop offset=".1" stopColor="#fff" stopOpacity="0" />
          <stop offset=".78" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" />
        </linearGradient>
        <mask
          id={`${id}-photo-clearance`}
          maskUnits="userSpaceOnUse"
          x="-36"
          y="-52"
          width="432"
          height="624"
          style={{ maskType: 'luminance' }}
        >
          <rect x="-36" y="-52" width="432" height="624" fill="#fff" />
          <rect
            width="360"
            height={bannerDepth}
            fill={`url(#${id}-photo-sides)`}
          />
          <rect
            width="360"
            height={bannerDepth}
            fill={`url(#${id}-photo-ends)`}
          />
        </mask>
        {/* One continuous material: threshold bands made smooth curves look chipped. */}
        <linearGradient
          id={`${id}-material`}
          x1="0"
          y1="0"
          x2="180"
          y2="260"
          gradientUnits="userSpaceOnUse"
          spreadMethod="reflect"
        >
          <stop offset="0" stopColor="var(--ornament-1)" />
          <stop offset=".28" stopColor="var(--ornament-1)" />
          <stop offset=".46" stopColor="var(--ornament-3)" />
          <stop offset=".5" stopColor="var(--metal-light)" />
          <stop offset=".54" stopColor="var(--ornament-3)" />
          <stop offset=".72" stopColor="var(--ornament-1)" />
          <stop offset="1" stopColor="var(--ornament-1)" />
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
      </defs>
      <g mask={`url(#${id}-photo-clearance)`}>
        {/* A tight contact shadow follows the metal, without a luminous halo. */}
        <MetalSurface
          href={`#${id}-contour`}
          transform="translate(.45 .85)"
          fill="var(--metal-shadow)"
          stroke="var(--metal-shadow)"
          strokeWidth="1.1"
          strokeLinejoin="round"
          opacity=".12"
        />
        <MetalSurface
          href={`#${id}-contour`}
          transform="translate(.3 .55)"
          fill="var(--metal-shadow)"
          opacity=".42"
        />
        <MetalSurface href={`#${id}-contour`} fill={`url(#${id}-material)`} />
        <MetalSurface
          href={`#${id}-contour`}
          fill="var(--metal-shadow)"
          opacity=".48"
          mask={`url(#${id}-dark-shoulder)`}
        />
        <MetalSurface
          href={`#${id}-contour`}
          fill="var(--metal-shadow)"
          opacity=".48"
          mask={`url(#${id}-dark-edge)`}
        />
        <MetalSurface
          href={`#${id}-contour`}
          fill="var(--ornament-4)"
          opacity=".64"
          mask={`url(#${id}-light-shoulder)`}
        />
        <MetalSurface
          href={`#${id}-contour`}
          fill="var(--metal-light)"
          opacity=".94"
          mask={`url(#${id}-light-edge)`}
        />
      </g>
    </svg>
  );
}

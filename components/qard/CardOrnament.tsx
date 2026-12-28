'use client';
import {
  memo,
  useEffect,
  useId,
  useRef,
  useState,
  type SVGProps,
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

/** A subpixel lip gives even the finest filaments room for a lit and shaded side. */
function MetalSurface({ fill, ...props }: SVGProps<SVGUseElement>) {
  return (
    <use
      fill={fill}
      stroke={fill}
      strokeWidth=".6"
      strokeLinejoin="round"
      {...props}
    />
  );
}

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
    let active = true;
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
          load();
        },
        { rootMargin: '200px 0px' },
      );
      observer.observe(frame.current);
    } else load();
    return () => {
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
      data-motion={moving ? 'living' : 'still'}
      data-animation-enabled={!still && !reduced && !thumbnail}
      data-thumbnail={thumbnail || undefined}
    >
      <defs>
        {/* A static shared silhouette is painted once. Motion only composites
            this surface; the lighting and path are not animated per frame. */}
        <path id={`${id}-contour`} d={data.outline} fillRule="evenodd" />
        {/* A static rounded height field gives the filaments an actual lighting
            response. It is composited as a single surface during the CSS drift. */}
        {!thumbnail && (
          <filter
            id={`${id}-polished`}
            x="-36"
            y="-52"
            width="432"
            height="624"
            filterUnits="userSpaceOnUse"
            colorInterpolationFilters="sRGB"
          >
            <feGaussianBlur
              in="SourceAlpha"
              stdDeviation=".65"
              result="height"
            />
            <feDiffuseLighting
              in="height"
              surfaceScale="1.8"
              diffuseConstant=".9"
              lightingColor="#fff"
              result="diffuse"
            >
              <feDistantLight azimuth="235" elevation="48" />
            </feDiffuseLighting>
            <feComposite
              in="diffuse"
              in2="SourceGraphic"
              operator="arithmetic"
              k1=".75"
              k2="0"
              k3=".35"
              k4="0"
              result="body"
            />
            <feSpecularLighting
              in="height"
              surfaceScale="1.8"
              specularConstant="1.15"
              specularExponent="12"
              lightingColor="var(--metal-light)"
              result="specular"
            >
              <feDistantLight azimuth="235" elevation="48" />
            </feSpecularLighting>
            <feComposite
              in="specular"
              in2="SourceAlpha"
              operator="in"
              result="reflection"
            />
            <feComposite
              in="body"
              in2="reflection"
              operator="arithmetic"
              k1="0"
              k2="1"
              k3="1"
              k4="0"
              result="metal"
            />
            <feComposite in="metal" in2="SourceAlpha" operator="in" />
          </filter>
        )}
        {!thumbnail && (
          <>
            {/* Keep the frame outside the photo crisp; soften only its inner filaments. */}
            <linearGradient id={`${id}-photo-sides`}>
              <stop offset="0" stopColor="#fff" />
              <stop offset=".025" stopColor="#ddd" />
              <stop offset=".07" stopColor="#ccc" />
              <stop offset=".93" stopColor="#ccc" />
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
          </>
        )}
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
          <stop offset="0" stopColor="var(--metal-body)" />
          <stop offset=".28" stopColor="var(--metal-body)" />
          <stop offset=".42" stopColor="var(--ornament-2)" />
          <stop offset=".5" stopColor="var(--ornament-4)" />
          <stop offset=".58" stopColor="var(--ornament-2)" />
          <stop offset=".72" stopColor="var(--metal-body)" />
          <stop offset="1" stopColor="var(--metal-body)" />
        </linearGradient>
      </defs>
      {thumbnail ? (
        <MetalSurface href={`#${id}-contour`} fill={`url(#${id}-material)`} />
      ) : (
        <g mask={`url(#${id}-photo-clearance)`}>
          {/* A tight contact shadow follows the metal, without a luminous halo. */}
          <MetalSurface
            href={`#${id}-contour`}
            transform="translate(.6 1.2)"
            fill="var(--metal-shadow)"
            stroke="var(--metal-shadow)"
            strokeWidth="1.4"
            strokeLinejoin="round"
            opacity=".22"
          />
          <MetalSurface
            href={`#${id}-contour`}
            transform="translate(.35 .7)"
            fill="var(--metal-shadow)"
            opacity=".85"
          />
          <MetalSurface
            href={`#${id}-contour`}
            fill={`url(#${id}-material)`}
            filter={`url(#${id}-polished)`}
          />
        </g>
      )}
    </svg>
  );
});

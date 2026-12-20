'use client';
import { useId } from 'react';
import { useReducedMotion } from 'motion/react';
import { ornamentId, ornamentPaths, ornamentStars } from '@/lib/qard/ornaments';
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
  if (kind === 'none') return null;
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
          id={id}
          x1="0"
          y1="0"
          x2="360"
          y2="520"
          gradientUnits="userSpaceOnUse"
          spreadMethod="reflect"
        >
          <stop offset="0" stopColor="var(--ornament-mid)" />
          <stop offset=".25" stopColor="var(--ornament-light)" />
          <stop offset=".47" stopColor="var(--ornament-color)" />
          <stop offset=".72" stopColor="var(--ornament-light)" />
          <stop offset="1" stopColor="var(--ornament-mid)" />
          {!reduced && !still && (
            <animateTransform
              attributeName="gradientTransform"
              type="translate"
              values="-35 -60;40 65;-35 -60"
              dur="16s"
              repeatCount="indefinite"
              calcMode="spline"
              keyTimes="0;.5;1"
              keySplines=".4 0 .6 1;.4 0 .6 1"
            />
          )}
        </linearGradient>
      </defs>
      <g
        fill="none"
        stroke={`url(#${id})`}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {kind === 'flame' && (
          <g fill={`url(#${id})`} stroke="none" opacity=".8">
            <path d="M5 95 C22 69 -13 60 0 29 C8 11 22 4 38 1 C13 16 6 36 15 50 C29 67 15 84 5 95Z" />
            <path d="M24 13 C62 -4 73 20 99 10 C122 0 124 -8 143 -10 C128 -1 126 14 105 18 C75 25 61 3 24 13Z" />
            <path d="M357 172 C337 199 346 212 356 226 C371 248 353 270 355 281 C362 253 360 245 351 232 C337 211 335 194 357 172Z" />
            <path d="M350 478 C331 509 306 504 287 516 C264 533 244 504 214 512 C247 498 266 525 285 512 C309 497 334 507 350 478Z" />
          </g>
        )}
        <rect
          x="5"
          y="5"
          width="350"
          height="510"
          rx="25"
          strokeWidth=".7"
          opacity=".55"
          vectorEffect="non-scaling-stroke"
        />
        {ornamentPaths[kind].map((path, i) => (
          <path
            key={path}
            d={path}
            strokeWidth={i % 3 === 0 ? 1.65 : 0.85}
            opacity={i % 3 === 2 ? 0.65 : 0.95}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {ornamentStars[kind]?.map(([x, y, r]) => (
          <path
            key={`${x}-${y}`}
            d={`M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r}Z`}
            fill={`url(#${id})`}
            strokeWidth=".6"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </g>
    </svg>
  );
}

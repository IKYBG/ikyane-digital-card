'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';

/** A compositor-only crossing keeps moving while the new page mounts. */
export function NavBubble({ index }: { index: number }) {
  const reduced = useReducedMotion();
  const [initialIndex] = useState(index);
  const bubble = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const node = bubble.current;
    if (!node) return;
    const painted = getComputedStyle(node);
    const from = painted.transform;
    const width = Number.parseFloat(painted.width);
    const current = from === 'none' ? 0 : new DOMMatrixReadOnly(from).m41;
    const distance = width
      ? Math.round(Math.abs(index - current / width) * 1000) / 1000
      : 0;
    const target = `translateX(${index * 100}%)`;
    node.style.transform = target;
    if (reduced || distance < 0.001) return;
    const animation = node.animate(
      [{ transform: from }, { transform: target }],
      {
        duration: Math.min(610, 280 + Math.max(0, distance - 1) * 110),
        easing:
          distance > 1
            ? 'cubic-bezier(.22, .72, .24, 1)'
            : 'cubic-bezier(.22, 1, .36, 1)',
      },
    );
    return () => {
      // Freeze the painted position before retargeting, including quick reversals.
      node.style.transform = getComputedStyle(node).transform;
      animation.cancel();
    };
  }, [index, reduced]);
  return (
    <span className="nav-bubble-track" aria-hidden="true">
      <i
        ref={bubble}
        style={{
          left: 0,
          right: 'auto',
          width: '20%',
          transform: `translateX(${initialIndex * 100}%)`,
        }}
      />
    </span>
  );
}

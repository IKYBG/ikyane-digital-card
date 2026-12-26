'use client';

import { useEffect } from 'react';
import { useMotionValue, useSpring } from 'motion/react';
import { cardTilt } from '@/lib/qard/card-interaction';

/** TiltedCard's perspective on a separate surface from the Safari-safe turn.
 * No gyroscope prompt, glare veil or perpetual frame loop. */
export function useCardTilt(reduced: boolean) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const scale = useMotionValue(1);
  const spring = { stiffness: 190, damping: 26, mass: 0.7 };
  const rotateX = useSpring(x, spring);
  const rotateY = useSpring(y, spring);
  const lift = useSpring(scale, spring);
  useEffect(() => {
    x.set(reduced ? 0 : 2);
    y.set(reduced ? 0 : -2);
    const hide = () => {
      if (!document.hidden) return;
      x.set(0);
      y.set(0);
      scale.set(1);
      rotateX.jump(0);
      rotateY.jump(0);
      lift.jump(1);
    };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, [reduced, x, y, scale, rotateX, rotateY, lift]);
  return {
    style: { rotateX, rotateY, scale: lift },
    reset(flat = false) {
      x.set(reduced || flat ? 0 : 2);
      y.set(reduced || flat ? 0 : -2);
      scale.set(1);
    },
    follow(clientX: number, clientY: number, rect: DOMRect, touch: boolean) {
      if (reduced) return;
      const tilt = cardTilt(
        clientX - rect.left,
        clientY - rect.top,
        rect.width,
        rect.height,
        touch,
      );
      x.set(tilt.rotateX);
      y.set(tilt.rotateY);
      scale.set(touch ? 1 : 1.015);
    },
  };
}

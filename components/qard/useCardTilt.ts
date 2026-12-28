'use client';

import { useEffect, useRef } from 'react';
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
  const canHover = useRef(false);
  useEffect(() => {
    const pointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const updatePointer = () => {
      canHover.current = pointer.matches && !reduced;
      x.set(0);
      y.set(0);
      scale.set(1);
      if (!canHover.current) {
        rotateX.jump(0);
        rotateY.jump(0);
        lift.jump(1);
      }
    };
    updatePointer();
    pointer.addEventListener('change', updatePointer);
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
    return () => {
      document.removeEventListener('visibilitychange', hide);
      pointer.removeEventListener('change', updatePointer);
    };
  }, [reduced, x, y, scale, rotateX, rotateY, lift]);
  return {
    style: { rotateX, rotateY, scale: lift },
    reset(_flat = false) {
      x.set(0);
      y.set(0);
      scale.set(1);
    },
    follow(clientX: number, clientY: number, rect: DOMRect, touch: boolean) {
      // Scrolling and swiping on glass should not also tilt the reading surface.
      if (reduced || touch || !canHover.current) return;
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

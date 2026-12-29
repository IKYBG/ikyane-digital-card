/** Times are seconds for Motion and milliseconds for the Web Animations API. */
export const qardMotion = {
  fast: 0.12,
  surface: 0.26,
  page: 0.35,
  flip: 0.48,
  ease: [0.243, 0.584, 0.201, 1] as const,
  sheet: [0.316, 0.656, 0.141, 1] as const,
  leave: [0.36, 0.04, 0.72, 0.5] as const,
  spring: { type: 'spring', stiffness: 395, damping: 37, mass: 0.85 } as const,
};

export const pushEase = `cubic-bezier(${qardMotion.ease.join(',')})`;
export const sheetEase = `cubic-bezier(${qardMotion.sheet.join(',')})`;

export const resizeTiming = { duration: 300, easing: pushEase };
export const revealTiming = {
  duration: qardMotion.surface * 1000,
  easing: pushEase,
};
export const revealFrames = [
  { opacity: 0.18, transform: 'translateY(6px)' },
  { opacity: 1, transform: 'translateY(0px)' },
];

// The account opens from its avatar. A small scale avoids moving the
// opposite corner too far on a tall screen. Other pages settle in place.
export function revealWorkspace(node: HTMLElement, path: string) {
  if (path === '/dashboard/menu')
    return node.animate(
      [
        { opacity: 0.2, transform: 'scale(0.96)', transformOrigin: '8% 0%' },
        { opacity: 1, transform: 'scale(1)', transformOrigin: '8% 0%' },
      ],
      { duration: qardMotion.page * 1000, easing: sheetEase },
    );
  return node.animate(revealFrames, revealTiming);
}

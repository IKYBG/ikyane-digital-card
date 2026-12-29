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
// A582, 02.31–02.66. The content keeps its width as the rounded opening
// expands vertically. Bound the travel on long lists and leave room for
// focus rings and the outer shadow when the mask is released.
export const revealTiming = { duration: 350, easing: 'linear' };
export const revealFrames: Keyframe[] = [
  {
    offset: 0,
    clipPath: 'inset(min(24%, 18svh) 4% round 36px)',
    transform: 'translate3d(0, 12svh, 0)',
  },
  {
    offset: 1 / 7,
    clipPath: 'inset(min(6%, 5svh) 1.5% round 28px)',
    transform: 'translate3d(0, 10svh, 0)',
  },
  {
    offset: 2 / 7,
    clipPath: 'inset(0% 0% round 18px)',
    transform: 'translate3d(0, 6svh, 0)',
  },
  {
    offset: 3 / 7,
    clipPath: 'inset(-12px -12px round 12px)',
    transform: 'translate3d(0, 2svh, 0)',
  },
  {
    offset: 4 / 7,
    clipPath: 'inset(-32px -32px round 8px)',
    transform: 'translate3d(0, .6svh, 0)',
  },
  {
    offset: 5 / 7,
    clipPath: 'inset(-48px -48px round 4px)',
    transform: 'translate3d(0, .2svh, 0)',
  },
  {
    offset: 1,
    clipPath: 'inset(-64px -64px round 0px)',
    transform: 'translate3d(0, 0, 0)',
  },
];

// Only the changing question moves. Keep the stepper and action row still.
export const questionFrames = [
  { transform: 'translateY(16px) scale(.96)', transformOrigin: '50% 0' },
  { transform: 'translateY(0px) scale(1)', transformOrigin: '50% 0' },
];
export const backQuestionFrames = [
  { transform: 'translateY(-16px) scale(.96)', transformOrigin: '50% 100%' },
  questionFrames[1],
];
export const questionTiming = { duration: 350, easing: pushEase };

export function revealWorkspace(
  node: HTMLElement,
  path: string,
  from?: string | null,
) {
  // A582, 17.37–17.67. Open from the account icon only when it was
  // actually available. A back action must not replay the avatar zoom.
  if (path === '/dashboard/menu' && from === '/dashboard')
    return node.animate(
      [
        { transform: 'scale(0.42)', transformOrigin: '6% 0%' },
        { transform: 'scale(1)', transformOrigin: '6% 0%' },
      ],
      { duration: 350, easing: sheetEase },
    );
  return node.animate(revealFrames, revealTiming);
}

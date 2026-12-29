/** Times are seconds for Motion and milliseconds for the Web Animations API.
 * The push follows the measured screen edge at 25.188–25.522 s. The sheet
 * travels farther and has a longer tail (60.228–60.713 s). */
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
export const pushTiming = {
  duration: qardMotion.page * 1000,
  easing: 'linear',
};
export const resizeTiming = { duration: 300, easing: pushEase };

// Normalized remaining travel at successive video frames. Map to the
// available width instead of hard-coding the size of the recorded device.
const edge = [
  240, 214, 178, 144, 115, 91, 71, 55, 42, 32, 24, 18, 14, 10, 8, 6, 4, 3, 2, 2,
  1, 0,
];
export function pushFrames(direction: number, distance: number) {
  return edge.map((x, i) => ({
    transform: `translate3d(${(direction * distance * x) / 240}%, 0, 0)`,
    opacity: 1 - (distance === 100 ? 0.06 : 0.32) * Math.max(0, 1 - i / 9),
  }));
}

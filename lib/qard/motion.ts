/** Shared rhythm: immediate feedback, short spatial transitions, a weighty card. */
export const qardMotion = {
  fast: 0.14,
  surface: 0.24,
  page: 0.28,
  flip: 0.48,
  ease: [0.22, 1, 0.36, 1] as const,
  spring: { type: 'spring', stiffness: 430, damping: 36, mass: 0.8 } as const,
};

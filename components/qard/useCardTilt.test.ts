import { afterEach, expect, it, vi } from 'vitest';

const hooks = vi.hoisted(() => ({ effects: [] as (() => () => void)[] }));
vi.mock('react', () => ({
  useRef: (current: unknown) => ({ current }),
  useEffect: (fn: () => () => void) => hooks.effects.push(fn),
}));
vi.mock('motion/react', () => ({
  useMotionValue: (initial: number) => {
    let value = initial;
    return {
      set: (next: number) => {
        value = next;
      },
      get: () => value,
    };
  },
  useSpring: (value: { set: (next: number) => void; get: () => number }) => ({
    ...value,
    jump: value.set,
  }),
}));
import { useCardTilt } from './useCardTilt';
afterEach(() => {
  hooks.effects.length = 0;
  vi.unstubAllGlobals();
});
const rect = { left: 0, top: 0, width: 300, height: 500 } as DOMRect;

function TiltHarness(fine: boolean, reduced = false) {
  const media = {
    matches: fine,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
  vi.stubGlobal('window', { matchMedia: () => media });
  vi.stubGlobal('document', {
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
  const tilt = useCardTilt(reduced);
  const cleanup = hooks.effects[0]();
  return { tilt, media, cleanup };
}
it('keeps touch scrolling flat, including after releasing the gesture', () => {
  const { tilt, cleanup } = TiltHarness(false);
  tilt.follow(270, 420, rect, true);
  tilt.reset();
  expect(tilt.style.rotateX.get()).toBe(0);
  expect(tilt.style.rotateY.get()).toBe(0);
  expect(tilt.style.scale.get()).toBe(1);
  cleanup();
});
it('retains mouse hover but returns to a flat resting position', () => {
  const { tilt, media, cleanup } = TiltHarness(true);
  tilt.follow(270, 420, rect, false);
  expect(tilt.style.rotateX.get()).not.toBe(0);
  tilt.reset();
  expect(tilt.style.rotateX.get()).toBe(0);
  tilt.follow(270, 420, rect, true);
  expect(tilt.style.rotateX.get()).toBe(0);
  cleanup();
  expect(media.removeEventListener).toHaveBeenCalled();
});
it('honours reduced motion even with a mouse', () => {
  const { tilt, cleanup } = TiltHarness(true, true);
  tilt.follow(270, 420, rect, false);
  expect(tilt.style.rotateX.get()).toBe(0);
  expect(tilt.style.scale.get()).toBe(1);
  cleanup();
});

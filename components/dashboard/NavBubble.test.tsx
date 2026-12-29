import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const h = vi.hoisted(() => ({
  current: 0,
  reduced: false,
  effect: null as null | (() => void | (() => void)),
  animate: vi.fn(),
  cancel: vi.fn(),
  node: {
    style: { transform: '' },
    animate: (...args: unknown[]) => h.animate(...args),
  },
}));
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useRef: () => ({ current: h.node }),
  useState: (initial: number) => [initial],
  useLayoutEffect: (fn: typeof h.effect) => {
    h.effect = fn;
  },
}));
vi.mock('motion/react', () => ({ useReducedMotion: () => h.reduced }));
import { NavBubble } from './NavBubble';
function navigate(index: number) {
  NavBubble({ index });
  return h.effect!();
}
beforeEach(() => {
  h.current = 0;
  h.reduced = false;
  vi.clearAllMocks();
  h.animate.mockReturnValue({ cancel: h.cancel, pause: vi.fn() });
  vi.stubGlobal('requestAnimationFrame', vi.fn());
  vi.stubGlobal('getComputedStyle', () => ({
    transform: `matrix(1, 0, 0, 1, ${h.current * 100}, 0)`,
    width: '100px',
  }));
  vi.stubGlobal(
    'DOMMatrixReadOnly',
    class {
      m41: number;
      constructor(matrix: string) {
        this.m41 = Number(matrix.slice(7, -1).split(',')[4]);
      }
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
});
it('starts on the selected destination without flying across the dock on mount', () => {
  h.current = 3;
  navigate(3);
  expect(h.node.style.transform).toBe('translateX(300%)');
  expect(h.animate).not.toHaveBeenCalled();
});
it('preserves nearby movement and gives a long crossing more travel time', () => {
  h.current = 1;
  navigate(2);
  const near = h.animate.mock.calls[0][1];
  expect(near.duration).toBe(290);
  h.current = 0;
  navigate(3);
  const far = h.animate.mock.calls[1][1];
  expect(far.duration).toBe(350);
  expect(far.duration).toBeGreaterThan(near.duration);
  expect(far.easing).not.toEqual(near.easing);
});
it('retargets from the actual in-flight position rather than the old destination', () => {
  const cancel = navigate(4);
  h.current = 1.5;
  cancel?.();
  expect(h.node.style.transform).toBe('matrix(1, 0, 0, 1, 150, 0)');
  expect(h.cancel).toHaveBeenCalledOnce();
  navigate(0);
  expect(h.animate.mock.calls[1][0][0].transform).toBe(
    'matrix(1, 0, 0, 1, 150, 0)',
  );
  expect(h.animate.mock.calls[1][1].duration).toBe(305);
});
it('uses the same timing in reverse and caps the duration', () => {
  h.current = 4;
  navigate(0);
  expect(h.animate.mock.calls[0][1].duration).toBe(380);
});
it('settles immediately when motion is reduced', () => {
  h.reduced = true;
  navigate(4);
  expect(h.node.style.transform).toBe('translateX(400%)');
  expect(h.animate).not.toHaveBeenCalled();
});

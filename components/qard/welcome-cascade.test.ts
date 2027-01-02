import { expect, it, vi } from 'vitest';
import {
  acceptSwipe,
  cascadePose,
  createCascade,
  deckStep,
  swipeAxis,
  swipePose,
} from './welcome-cascade';

it('keeps decisive interrupted swipes but respects a retreat or a slight drift', () => {
  for (const sign of [-1, 1]) {
    expect(deckStep(sign * 116, 116, 0, true)).toBe(-sign);
    expect(deckStep(sign * 42, 44, 0, true)).toBe(-sign);
    expect(deckStep(sign * 10, 10, sign, true)).toBe(0);
    expect(deckStep(sign * 35, 92, 0, true)).toBe(0);
    expect(deckStep(sign * 18, 18, sign, false)).toBe(-sign);
  }
});

it('waits for direction, keeps a curved swipe and distinguishes a flick from a retreat', () => {
  expect(swipeAxis(7, 9)).toBeUndefined();
  expect(swipeAxis(19, 20)).toBe('x');
  expect(swipeAxis(4, 17)).toBe('y');
  expect(acceptSwipe(5, 5, 1)).toBe(false);
  expect(acceptSwipe(-18, 18, -0.8)).toBe(true);
  expect(acceptSwipe(68, 96, -0.2)).toBe(true);
  expect(acceptSwipe(24, 96, -0.2)).toBe(false);
});

it('moves the front card in either direction and always finishes in the correct resting slots', () => {
  for (const start of [0, 1, 2]) {
    expect(swipePose(start, start, -0.2).transform).toContain(
      'translate3d(max(',
    );
    expect(swipePose(start, start, 0.2).transform).toContain(
      'translate3d(min(-',
    );
    for (let i = -200; i <= 200; i++) {
      const poses = [0, 1, 2].map((n) => swipePose(n, start, i / 100));
      expect(new Set(poses.map((p) => p.zIndex)).size).toBe(3);
      if (i % 100 === 0)
        poses.forEach((p, n) =>
          expect(p).toEqual(cascadePose(n, start + i / 100)),
        );
    }
  }
});

it('settles after a re-grab, cancellation, rapid reversal or reduced motion', () => {
  const leaves = Array.from({ length: 3 }, () => ({
    style: { transform: '', zIndex: '' },
    lastElementChild: { style: {} },
  }));
  const stack = { children: leaves } as unknown as HTMLElement;
  const frames = new Map<number, FrameRequestCallback>();
  let id = 0;
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
    frames.set(++id, fn);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (key: number) => frames.delete(key));
  const tick = (ms: number) => {
    const callbacks = Array.from(frames.values());
    frames.clear();
    callbacks.forEach((fn) => fn(performance.now() + ms));
  };
  try {
    const deck = createCascade(1);
    // A quick release before the next paint must keep the last finger position.
    deck.drag(stack, deck.begin() + 0.23);
    deck.settle(stack, 2, 0.001, false);
    expect(leaves[1].style.transform).toBe(swipePose(1, 1, 0.23).transform);
    expect(frames.size).toBe(1);
    tick(500);
    expect(leaves[2].style.transform).toBe('none');
    deck.settle(stack, 1, 0, true);
    const start = deck.begin();
    deck.drag(stack, start - 0.15);
    deck.drag(stack, start - 0.25);
    expect(frames.size).toBe(1);
    tick(16);
    expect(leaves[1].style.transform).toBe(swipePose(1, 1, -0.25).transform);
    deck.settle(stack, 0, -0.001, false);
    tick(140);
    deck.drag(stack, deck.begin() + 0.25);
    tick(16);
    deck.settle(stack, 1, 0.002, false);
    tick(600);
    expect(leaves[1].style.transform).toBe('none');
    deck.drag(stack, deck.begin() + 0.1);
    tick(16);
    deck.settle(stack, 1, 0, false);
    tick(600);
    expect(leaves[1].style.transform).toBe('none');
    deck.settle(stack, 2, 0, true);
    expect(leaves[2].style.transform).toBe('none');
    expect(deck.moving()).toBe(false);
    expect(frames.size).toBe(0);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('cycles in either direction without changing which card is on top', () => {
  for (let step = -12; step <= 12; step++) {
    const active = ((step % 3) + 3) % 3;
    expect(cascadePose(active, step)).toEqual({
      transform: 'none',
      zIndex: 4,
      opacity: 0,
    });
    expect(cascadePose((active + 1) % 3, step).opacity).toBeCloseTo(0.17);
    expect(cascadePose((active + 2) % 3, step).opacity).toBeCloseTo(0.29);
  }
});
it('keeps distinct drawing layers throughout a drag and swaps out of sight', () => {
  for (let i = 0; i <= 100; i++) {
    const poses = [0, 1, 2].map((n) => cascadePose(n, i / 100));
    expect(new Set(poses.map((p) => p.zIndex)).size).toBe(3);
    if (i !== 59 && i < 100) expect(poses[0].zIndex).toBe(i < 59 ? 4 : 1);
    if (i === 59) expect(poses[0].transform).toContain('min(-152.');
  }
});

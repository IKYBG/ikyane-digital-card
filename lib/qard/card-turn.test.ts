import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { turnCard } from './card-turn';

let element: HTMLElement;
let outgoing: HTMLElement;
let incoming: HTMLElement;
let documentState: EventTarget & { hidden: boolean };
let frames: Map<number, FrameRequestCallback>;
let frameId: number;
const advanceFrame = (now: number) => {
  const pending = [...frames.values()];
  frames.clear();
  pending.forEach((callback) => callback(now));
};
const scale = () =>
  Number(element.style.transform.match(/matrix3d\(([^,]+)/)?.[1]);
const finishFrames = (start = 0) => {
  for (let t = start; frames.size && t < start + 2000; t += 16) advanceFrame(t);
};
beforeEach(() => {
  vi.useFakeTimers();
  frames = new Map();
  frameId = 0;
  documentState = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal('document', documentState);
  vi.stubGlobal('location', { search: '' });
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++frameId, callback);
    return frameId;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  outgoing = {
    dataset: { cardFace: 'front' },
    style: { opacity: '' },
  } as unknown as HTMLElement;
  incoming = { style: { opacity: '' } } as HTMLElement;
  element = {
    dataset: {},
    style: { transform: '' },
    querySelector: (selector: string) =>
      selector.includes(':not') ? outgoing : incoming,
  } as unknown as HTMLElement;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('paints both complete halves and changes the face only on the edge, before reopening', async () => {
  const swap = vi.fn();
  const finish = vi.fn();
  const pending = turnCard(element, {
    swap,
    finish,
    signal: new AbortController().signal,
  });
  const closing: number[] = [];
  const opening: number[] = [];
  for (let t = 0; t <= 480; t += 16) {
    advanceFrame(t);
    if (outgoing.style.opacity === '1') closing.push(scale());
    else opening.push(scale());
    expect(swap).not.toHaveBeenCalled();
    expect(incoming.style.opacity).toBe(
      outgoing.style.opacity === '1' ? '0' : '1',
    );
  }
  expect(closing[0]).toBe(1);
  expect(closing.length).toBeGreaterThan(10);
  expect(closing.every((value, i) => i === 0 || value < closing[i - 1])).toBe(
    true,
  );
  expect(opening[0]).toBe(0.012);
  expect(opening.length).toBeGreaterThan(10);
  expect(opening.every((value, i) => i === 0 || value > opening[i - 1])).toBe(
    true,
  );
  finishFrames(496);
  await pending;
  expect(swap).toHaveBeenCalledOnce();
  expect(finish).toHaveBeenCalledOnce();
  expect(element.style.transform).toBe('');
  expect(outgoing.style.opacity).toBe('');
  expect(incoming.style.opacity).toBe('');
  expect(element.dataset.turning).toBeUndefined();
});

it('carries through the edge without a second easing stop and reverses the return gesture', async () => {
  const sampleTurn = async (face: string) => {
    outgoing.dataset.cardFace = face;
    const pending = turnCard(element, {
      swap: vi.fn(),
      finish: vi.fn(),
      signal: new AbortController().signal,
    });
    const samples: { scale: number; perspective: number }[] = [];
    for (let t = 0; t <= 480; t += 16) {
      advanceFrame(t);
      samples.push({
        scale: scale(),
        perspective: Number(element.style.transform.split(',')[3]),
      });
    }
    finishFrames(496);
    await pending;
    return samples;
  };
  const front = await sampleTurn('front');
  const back = await sampleTurn('back');
  // At 60 Hz the edge remains legible but must not linger as a separate beat.
  expect(front.filter((frame) => frame.scale < 0.1).length).toBeLessThanOrEqual(
    3,
  );
  expect(front.every((frame) => frame.scale >= 0.012 && frame.scale <= 1)).toBe(
    true,
  );
  expect(front.every((frame) => Math.abs(frame.perspective) <= 0.000556)).toBe(
    true,
  );
  expect(front.some((frame) => frame.perspective > 0.0002)).toBe(true);
  expect(front.some((frame) => frame.perspective < -0.0002)).toBe(true);
  back.forEach((frame, i) => {
    expect(frame.scale).toBe(front[i].scale);
    expect(frame.perspective).toBeCloseTo(-front[i].perspective, 7);
  });
});

it('does not consume the closing half while Safari delays the first frame', async () => {
  const swap = vi.fn();
  const pending = turnCard(element, {
    swap,
    finish: vi.fn(),
    signal: new AbortController().signal,
  });
  advanceFrame(500);
  expect(scale()).toBe(1);
  advanceFrame(516);
  expect(scale()).toBeLessThan(1);
  expect(scale()).toBeGreaterThan(0.9);
  expect(outgoing.style.opacity).toBe('1');
  finishFrames(532);
  await pending;
  expect(swap).toHaveBeenCalledOnce();
});

it.each(['front', 'back'])(
  'follows a rightward slider from the %s face and preserves the existing turn geometry',
  async (face) => {
    outgoing.dataset.cardFace = face;
    const pending = turnCard(element, {
      swap: vi.fn(),
      finish: vi.fn(),
      signal: new AbortController().signal,
      direction: 'right',
    });
    advanceFrame(0);
    advanceFrame(100);
    // Positive perspective makes the right edge recede: a positive Y rotation.
    expect(Number(element.style.transform.split(',')[3])).toBeGreaterThan(0);
    expect(outgoing.style.opacity).toBe('1');
    finishFrames(116);
    await pending;
  },
);

it('reverses the turn for a leftward direct swipe', async () => {
  const pending = turnCard(element, {
    swap: vi.fn(),
    finish: vi.fn(),
    signal: new AbortController().signal,
    direction: 'left',
  });
  advanceFrame(0);
  advanceFrame(100);
  expect(Number(element.style.transform.split(',')[3])).toBeLessThan(0);
  finishFrames(116);
  await pending;
});

it('bounds missed-frame progress and paints the midpoint instead of skipping a half-turn', async () => {
  const controller = new AbortController();
  const swap = vi.fn();
  const pending = turnCard(element, {
    swap,
    finish: vi.fn(),
    signal: controller.signal,
  });
  advanceFrame(0);
  advanceFrame(400);
  expect(scale()).toBeGreaterThan(0.9);
  expect(outgoing.style.opacity).toBe('1');
  for (let n = 2; n <= 8; n++) advanceFrame(n * 400);
  expect(scale()).toBe(0.012);
  expect(incoming.style.opacity).toBe('1');
  expect(swap).not.toHaveBeenCalled();
  controller.abort();
  await pending;
});

it('commits React before restoring temporary styles and restores existing styles exactly', async () => {
  element.style.transform = 'translateX(1px)';
  outgoing.style.opacity = '.9';
  incoming.style.opacity = '.1';
  const swap = vi.fn(() => {
    expect(scale()).toBe(1);
    expect(incoming.style.opacity).toBe('1');
  });
  const pending = turnCard(element, {
    swap,
    finish: vi.fn(),
    signal: new AbortController().signal,
  });
  finishFrames();
  await pending;
  expect(swap).toHaveBeenCalledOnce();
  expect(element.style.transform).toBe('translateX(1px)');
  expect(outgoing.style.opacity).toBe('.9');
  expect(incoming.style.opacity).toBe('.1');
});

it('settles immediately for reduced motion without scheduling frames', async () => {
  const swap = vi.fn();
  const finish = vi.fn();
  await turnCard(element, {
    swap,
    finish,
    reducedMotion: true,
    signal: new AbortController().signal,
  });
  expect(frames.size).toBe(0);
  expect(swap).toHaveBeenCalledOnce();
  expect(finish).toHaveBeenCalledOnce();
});

it('recovers a suspended frame clock without leaving the card locked', async () => {
  const swap = vi.fn();
  const finish = vi.fn();
  const pending = turnCard(element, {
    swap,
    finish,
    signal: new AbortController().signal,
  });
  await vi.advanceTimersByTimeAsync(1800);
  await pending;
  expect(swap).toHaveBeenCalledOnce();
  expect(finish).toHaveBeenCalledOnce();
  expect(frames.size).toBe(0);
  expect(element.dataset.turning).toBeUndefined();
});

it('finishes the destination when Safari backgrounds the tab mid-turn', async () => {
  const swap = vi.fn();
  const finish = vi.fn();
  const pending = turnCard(element, {
    swap,
    finish,
    signal: new AbortController().signal,
  });
  advanceFrame(0);
  documentState.hidden = true;
  documentState.dispatchEvent(new Event('visibilitychange'));
  await pending;
  expect(swap).toHaveBeenCalledOnce();
  expect(finish).toHaveBeenCalledOnce();
  expect(frames.size).toBe(0);
});

it('cancels on unmount without changing React state or focusing detached content', async () => {
  const controller = new AbortController();
  const swap = vi.fn();
  const finish = vi.fn();
  const pending = turnCard(element, {
    swap,
    finish,
    signal: controller.signal,
  });
  advanceFrame(0);
  controller.abort();
  await pending;
  expect(swap).not.toHaveBeenCalled();
  expect(finish).not.toHaveBeenCalled();
  expect(frames.size).toBe(0);
  expect(element.style.transform).toBe('');
  expect(element.dataset.turning).toBeUndefined();
});

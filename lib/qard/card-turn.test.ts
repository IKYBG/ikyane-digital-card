import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { turnCard } from './card-turn';

let animations: {
  finished: Promise<void>;
  resolve: () => void;
  reject: () => void;
  cancel: ReturnType<typeof vi.fn>;
}[];
let element: HTMLElement;
let visibility: EventTarget & { hidden: boolean };
beforeEach(() => {
  vi.useFakeTimers();
  animations = [];
  visibility = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal('document', visibility);
  vi.stubGlobal('location', { search: '' });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  element = {
    dataset: {},
    style: { removeProperty: vi.fn() },
    animate: vi.fn(() => {
      let resolve!: () => void;
      let reject!: () => void;
      const finished = new Promise<void>((yes, no) => {
        resolve = yes;
        reject = () => no(new Error('cancelled'));
      });
      const animation = {
        finished,
        resolve,
        reject,
        cancel: vi.fn(() => reject()),
      };
      animations.push(animation);
      return animation;
    }),
  } as unknown as HTMLElement;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('keeps the outgoing content until its actual animation finishes, then opens and unlocks', async () => {
  const swap = vi.fn();
  const finish = vi.fn();
  const pending = turnCard(element, {
    swap,
    finish,
    signal: new AbortController().signal,
  });
  await vi.advanceTimersByTimeAsync(500);
  expect(swap).not.toHaveBeenCalled(); // no midpoint timer or CSS delay
  expect(animations).toHaveLength(1);
  animations[0].resolve();
  await Promise.resolve();
  expect(swap).toHaveBeenCalledTimes(1);
  expect(animations).toHaveLength(2);
  expect(finish).not.toHaveBeenCalled();
  animations[1].resolve();
  await pending;
  expect(finish).toHaveBeenCalledTimes(1);
  expect(element.dataset.turning).toBeUndefined();
  // oxlint-disable-next-line typescript/unbound-method -- this property is a test spy
  expect(element.style.removeProperty).toHaveBeenCalledWith('transform');
});

it('settles immediately without animations when reduced motion is requested', async () => {
  const swap = vi.fn();
  const finish = vi.fn();
  await turnCard(element, {
    swap,
    finish,
    reducedMotion: true,
    signal: new AbortController().signal,
  });
  expect(animations).toHaveLength(0);
  expect(swap).toHaveBeenCalledOnce();
  expect(finish).toHaveBeenCalledOnce();
});

it('recovers a suspended animation without leaving the card locked at its edge', async () => {
  const swap = vi.fn();
  const finish = vi.fn();
  const pending = turnCard(element, {
    swap,
    finish,
    signal: new AbortController().signal,
  });
  await vi.advanceTimersByTimeAsync(5100);
  await pending;
  expect(swap).toHaveBeenCalledOnce();
  expect(finish).toHaveBeenCalledOnce();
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
  animations[0].resolve();
  await Promise.resolve();
  visibility.hidden = true;
  visibility.dispatchEvent(new Event('visibilitychange'));
  await pending;
  expect(swap).toHaveBeenCalledOnce();
  expect(finish).toHaveBeenCalledOnce();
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
  controller.abort();
  await pending;
  expect(swap).not.toHaveBeenCalled();
  expect(finish).not.toHaveBeenCalled();
  expect(element.dataset.turning).toBeUndefined();
});

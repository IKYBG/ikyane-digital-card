import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { turnCard } from './card-turn';

let animations: {
  finished: Promise<void>;
  resolve: () => void;
  reject: () => void;
  cancel: ReturnType<typeof vi.fn>;
  startTime: number | null;
  target: string;
}[];
let element: HTMLElement;
let visibility: EventTarget & {
  hidden: boolean;
  timeline: { currentTime: number };
};
const createAnimation = (target: string) =>
  vi.fn(() => {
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
      startTime: null as number | null,
      target,
    };
    animations.push(animation);
    return animation;
  });
beforeEach(() => {
  vi.useFakeTimers();
  animations = [];
  visibility = Object.assign(new EventTarget(), {
    hidden: false,
    timeline: { currentTime: 1234 },
  });
  vi.stubGlobal('document', visibility);
  vi.stubGlobal('location', { search: '' });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  const outgoing = { animate: createAnimation('outgoing') };
  const incoming = { animate: createAnimation('incoming') };
  element = {
    dataset: {},
    style: {},
    querySelector: (selector: string) =>
      selector.includes(':not') ? outgoing : incoming,
    animate: createAnimation('support'),
  } as unknown as HTMLElement;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('keeps one continuous transform alive across the midpoint, without an inline edge or React commit', async () => {
  const swap = vi.fn();
  const finish = vi.fn();
  const pending = turnCard(element, {
    swap,
    finish,
    signal: new AbortController().signal,
  });
  await vi.advanceTimersByTimeAsync(270);
  expect(swap).not.toHaveBeenCalled();
  expect(animations.filter((a) => a.target === 'support')).toHaveLength(1);
  expect(animations.every((a) => a.startTime === 1234)).toBe(true);
  expect(animations.every((a) => a.cancel.mock.calls.length === 0)).toBe(true);
  expect(element.style).toEqual({});
  animations.forEach((a) => a.resolve());
  await pending;
  expect(swap).toHaveBeenCalledOnce();
  expect(finish).toHaveBeenCalledOnce();
  expect(element.dataset.turning).toBeUndefined();
});

it('holds final painted effects until both face effects have finished and React is committed', async () => {
  const finish = vi.fn();
  const swap = vi.fn(() =>
    expect(animations.every((a) => a.cancel.mock.calls.length === 0)).toBe(
      true,
    ),
  );
  const pending = turnCard(element, {
    swap,
    finish,
    signal: new AbortController().signal,
  });
  animations[0].resolve();
  await Promise.resolve();
  expect(swap).not.toHaveBeenCalled();
  animations.slice(1).forEach((a) => a.resolve());
  await pending;
  expect(swap).toHaveBeenCalledOnce();
  expect(finish).toHaveBeenCalledOnce();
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

it('recovers a suspended animation without leaving the card locked', async () => {
  const swap = vi.fn();
  const finish = vi.fn();
  const pending = turnCard(element, {
    swap,
    finish,
    signal: new AbortController().signal,
  });
  await vi.advanceTimersByTimeAsync(1300);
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

import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { bindPullRefresh, pullDistance } from './pull-refresh';
class FakeElement extends EventTarget {
  parentElement: FakeElement | null = null;
  scrollHeight = 100;
  clientHeight = 100;
  blocked = false;
  closest() {
    return this.blocked ? this : null;
  }
}
let target: FakeElement;
let root: EventTarget & {
  body: FakeElement;
  querySelector: ReturnType<typeof vi.fn>;
};
let dispose: () => void;
let move = vi.fn<(distance: number) => void>();
let release = vi.fn<(armed: boolean) => void>();
function touch(
  type: string,
  x: number,
  y: number,
  count = 1,
  cancelable = true,
) {
  const event = new Event(type, { cancelable });
  Object.defineProperties(event, {
    target: { value: target },
    touches: {
      value: Array.from({ length: count }, () => ({ clientX: x, clientY: y })),
    },
  });
  root.dispatchEvent(event);
  return event;
}
beforeEach(() => {
  target = new FakeElement();
  root = Object.assign(new EventTarget(), {
    body: new FakeElement(),
    querySelector: vi.fn(() => null),
  });
  vi.stubGlobal('Element', FakeElement);
  vi.stubGlobal('document', root);
  vi.stubGlobal('window', { scrollY: 0 });
  vi.stubGlobal('getComputedStyle', () => ({ overflowY: 'auto' }));
  move = vi.fn();
  release = vi.fn();
  dispose = bindPullRefresh({ canStart: () => true, move, release });
});
afterEach(() => {
  dispose();
  vi.unstubAllGlobals();
});
it('requires a deliberate distance and releases only once', () => {
  touch('touchstart', 0, 0);
  expect(touch('touchmove', 0, 180).defaultPrevented).toBe(true);
  touch('touchend', 0, 180, 0);
  touch('touchend', 0, 180, 0);
  expect(release).toHaveBeenCalledExactlyOnceWith(true);
  expect(pullDistance(1000)).toBe(96);
});
it.each(['short', 'horizontal', 'up', 'multitouch', 'cancel', 'uncancelable'])(
  'never refreshes an accidental %s gesture',
  (kind) => {
    touch('touchstart', 0, 0);
    if (kind === 'short') touch('touchmove', 0, 50);
    if (kind === 'horizontal') touch('touchmove', 100, 20);
    if (kind === 'up') touch('touchmove', 0, -100);
    if (kind === 'multitouch') touch('touchmove', 0, 200, 2);
    if (kind === 'cancel') {
      touch('touchmove', 0, 200);
      touch('touchcancel', 0, 200, 0);
    }
    if (kind === 'uncancelable') touch('touchmove', 0, 200, 1, false);
    touch('touchend', 0, 200, 0);
    expect(release).not.toHaveBeenCalledWith(true);
  },
);
it.each(['form', 'inner scroll', 'page scroll', 'dialog'])(
  'leaves %s interactions alone',
  (kind) => {
    if (kind === 'form') target.blocked = true;
    if (kind === 'inner scroll') target.scrollHeight = 200;
    if (kind === 'page scroll') window.scrollY = 10;
    if (kind === 'dialog') root.querySelector.mockReturnValue(target as never);
    touch('touchstart', 0, 0);
    touch('touchmove', 0, 200);
    touch('touchend', 0, 200, 0);
    expect(move).not.toHaveBeenCalled();
    expect(release).not.toHaveBeenCalled();
  },
);
it('cancels when the finger returns above the release threshold and cleans listeners', () => {
  touch('touchstart', 0, 0);
  touch('touchmove', 0, 200);
  touch('touchmove', 0, 50);
  touch('touchend', 0, 50, 0);
  expect(release).toHaveBeenCalledExactlyOnceWith(false);
  dispose();
  move.mockClear();
  touch('touchstart', 0, 0);
  touch('touchmove', 0, 200);
  expect(move).not.toHaveBeenCalled();
});

it('does not measure ancestor layout on taps, horizontal swipes or upward scrolls', () => {
  const measure = vi.fn(() => 100);
  Object.defineProperty(target, 'scrollHeight', { get: measure });
  touch('touchstart', 0, 0);
  touch('touchend', 0, 0, 0);
  touch('touchstart', 0, 0);
  touch('touchmove', 50, 2);
  touch('touchstart', 0, 0);
  touch('touchmove', 0, -50);
  expect(measure).not.toHaveBeenCalled();
  touch('touchstart', 0, 0);
  touch('touchmove', 0, 50);
  touch('touchmove', 0, 90);
  expect(measure).toHaveBeenCalledOnce();
});

it('removes the non-passive listener below the top and restores it on return', () => {
  const add = vi.spyOn(root, 'addEventListener');
  const remove = vi.spyOn(root, 'removeEventListener');
  window.scrollY = 35;
  root.dispatchEvent(new Event('scroll'));
  expect(remove).toHaveBeenCalledWith('touchmove', expect.any(Function));
  window.scrollY = 0;
  root.dispatchEvent(new Event('scroll'));
  expect(add).toHaveBeenCalledWith('touchmove', expect.any(Function), {
    passive: false,
  });
  touch('touchstart', 0, 0);
  expect(touch('touchmove', 0, 150).defaultPrevented).toBe(true);
});

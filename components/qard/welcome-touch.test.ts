import { expect, it, vi } from 'vitest';
import { bindWelcomeTouch, type FanInput } from './welcome-touch';
import { swipeAxis } from './welcome-cascade';

function setup() {
  const host = new EventTarget();
  const handle = vi.fn(
    (point: FanInput, multi: boolean) =>
      !multi && swipeAxis(point.clientX - 200, point.clientY - 240) === 'x',
  );
  const dispose = bindWelcomeTouch(host as HTMLElement, handle);
  function fire(type: string, x: number, y = 240, count = 1) {
    const finger = { clientX: x, clientY: y, identifier: 3, target: host };
    const event = Object.assign(new Event(type, { cancelable: true }), {
      touches: Array(count).fill(finger),
      changedTouches: [finger],
    });
    host.dispatchEvent(event);
    return event.defaultPrevented;
  }
  return { fire, handle, dispose };
}

it('keeps tracking a curved thumb after pointer cancellation and releases only once', () => {
  const { fire, handle, dispose } = setup();
  expect(fire('touchstart', 200)).toBe(false);
  expect(fire('touchmove', 176, 258)).toBe(true);
  fire('pointercancel', 0);
  expect(fire('touchmove', 93, 264)).toBe(true);
  expect(fire('touchend', 80, 266, 0)).toBe(true);
  fire('touchcancel', 0, 0, 0);
  expect(handle.mock.calls.map(([p]) => p.clientX)).toEqual([200, 176, 93, 80]);
  expect(handle.mock.calls.at(-1)?.[0].type).toBe('pointerup');
  dispose();
  fire('touchstart', 200);
  expect(handle).toHaveBeenCalledTimes(4);
});

it('leaves taps and vertical scrolling native and cancels a pinch without a second release', () => {
  const { fire, handle, dispose } = setup();
  fire('touchstart', 200);
  expect(fire('touchend', 201, 241, 0)).toBe(false);
  fire('touchstart', 200);
  expect(fire('touchmove', 196, 160)).toBe(false);
  expect(fire('touchend', 194, 110, 0)).toBe(false);
  fire('touchstart', 200);
  fire('touchmove', 270);
  expect(fire('touchstart', 260, 240, 2)).toBe(false);
  fire('touchend', 290, 240, 0);
  expect(handle).toHaveBeenLastCalledWith(
    expect.objectContaining({ type: 'pointercancel', clientX: 270 }),
    true,
  );
  dispose();
});

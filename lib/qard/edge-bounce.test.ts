import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { bindEdgeBounce, edgeOffset, releaseFrames } from './edge-bounce';
class Content {
  isConnected = true;
  parentElement = null;
  style = {
    translate: '',
    removeProperty: () => {
      this.style.translate = '';
    },
  };
  animate = vi.fn(() => ({ cancel: vi.fn(), onfinish: null }));
  closest(selector: string) {
    return selector === '.qard-scene' ? this : null;
  }
  matches() {
    return false;
  }
  querySelector(selector: string) {
    return selector === '.workspace-content' ? this : null;
  }
}
let target: Content;
let dispose: () => void;
let reduced = false;
function touch(type: string, x: number, y: number) {
  const event = new Event(type, { cancelable: true });
  Object.defineProperties(event, {
    target: { value: target },
    touches: {
      value:
        type === 'touchend' ? [] : [{ clientX: x, clientY: y, identifier: 1 }],
    },
  });
  document.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(false);
}
beforeEach(() => {
  reduced = false;
  target = new Content();
  vi.stubGlobal('Element', Content);
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal(
    'document',
    Object.assign(new EventTarget(), {
      documentElement: { dataset: {}, scrollHeight: 1044, clientHeight: 844 },
      querySelector: () => null,
    }),
  );
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return reduced;
    },
  }));
  vi.stubGlobal('scrollY', 200);
  vi.stubGlobal('innerWidth', 390);
  dispose = bindEdgeBounce();
});
afterEach(() => {
  dispose();
  vi.unstubAllGlobals();
});
it('resists progressively and caps overshoot', () => {
  expect(edgeOffset(-30)).toBe(0);
  expect(edgeOffset(160)).toBeCloseTo(53.96, 1);
  expect(edgeOffset(9999)).toBeLessThanOrEqual(114);
  expect(edgeOffset(160) - edgeOffset(80)).toBeLessThan(edgeOffset(80));
});
it('releases the foreground once without taking the native scroll gesture', () => {
  touch('touchstart', 100, 640);
  touch('touchmove', 100, 480);
  expect(target.style.translate).toBe('0 -' + edgeOffset(160) + 'px');
  touch('touchend', 0, 0);
  expect(target.style.translate).toBe('');
  expect(target.animate).toHaveBeenCalledOnce();
});
it.each(['horizontal', 'reduced', 'middle', 'keyboard'])(
  'does not settle on %s',
  (scenario) => {
    reduced = scenario === 'reduced';
    if (scenario === 'keyboard')
      document.documentElement.dataset.nativeKeyboard = 'true';
    if (scenario === 'middle') vi.stubGlobal('scrollY', 40);
    touch('touchstart', 10, 600);
    touch('touchmove', scenario === 'horizontal' ? 300 : 10, 500);
    touch('touchend', 0, 0);
    expect(target.animate).not.toHaveBeenCalled();
    expect(target.style.translate).toBe('');
  },
);
it('follows a short page in either direction and through neutral', () => {
  Object.defineProperty(document.documentElement, 'scrollHeight', {
    value: 844,
  });
  vi.stubGlobal('scrollY', 0);
  touch('touchstart', 8, 320);
  touch('touchmove', 8, 400);
  expect(target.style.translate).toBe('0 ' + edgeOffset(80) + 'px');
  touch('touchmove', 8, 220);
  expect(target.style.translate).toBe('0 -' + edgeOffset(100) + 'px');
  touch('touchend', 0, 0);
  expect(target.animate).toHaveBeenCalledOnce();
});
it('counts only the part of a drag past the last scrollable pixel', () => {
  vi.stubGlobal('scrollY', 160);
  touch('touchstart', 110, 400);
  touch('touchmove', 110, 390);
  vi.stubGlobal('scrollY', 200);
  touch('touchmove', 110, 330);
  expect(target.style.translate).toBe('0 -' + edgeOffset(20) + 'px');
});
it('coasts to a soft stop when inertia reaches the bottom after release', () => {
  vi.stubGlobal('scrollY', 129);
  touch('touchstart', 110, 400);
  touch('touchmove', 110, 310);
  touch('touchend', 0, 0);
  expect(target.animate).not.toHaveBeenCalled();
  vi.stubGlobal('scrollY', 200);
  document.dispatchEvent(new Event('scroll'));
  expect(target.animate).toHaveBeenCalledOnce();
});
it.each(['touchcancel', 'touchstart'])(
  'settles an interrupted drag once on %s',
  (type) => {
    touch('touchstart', 110, 400);
    touch('touchmove', 110, 310);
    touch(type, 111, 312);
    expect(target.style.translate).toBe('');
    expect(target.animate).toHaveBeenCalledOnce();
    const animation = target.animate.mock.results[0].value;
    touch('touchstart', 120, 350);
    touch('touchend', 0, 0);
    expect(animation.cancel).not.toHaveBeenCalled();
    animation.onfinish();
    expect(animation.cancel).toHaveBeenCalledOnce();
  },
);
it('starts exactly at release, preserves momentum and settles with one small rebound', () => {
  const held = releaseFrames(35, 0);
  expect(held[0]).toBe(35);
  expect(held.at(-1)).toBe(0);
  expect(held[12]).toBeGreaterThan(8);
  expect(Math.min(...held)).toBeLessThan(0);
  expect(Math.min(...held)).toBeGreaterThan(-0.7);
  expect(held.slice(24).every((v) => v <= 0)).toBe(true);
  const flick = releaseFrames(35, 2);
  expect(flick[1]).toBeGreaterThan(35);
  expect(Math.max(...releaseFrames(111, 12))).toBeLessThan(114);
  expect(Math.min(...releaseFrames(10, -12))).toBeGreaterThan(-0.5);
});

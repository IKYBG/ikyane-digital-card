import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { bindBottomBounce, edgeOffset } from './edge-bounce';
class Content {
  parentElement = null;
  style = {
    translate: '',
    removeProperty: () => {
      this.style.translate = '';
    },
  };
  animate = vi.fn(() => ({ cancel: vi.fn(), onfinish: null }));
  closest(selector: string) {
    return selector.includes('.workspace-content') ? this : null;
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
  vi.stubGlobal('requestAnimationFrame', (fn: () => void) => {
    fn();
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  dispose = bindBottomBounce();
});
afterEach(() => {
  dispose();
  vi.unstubAllGlobals();
});
it('resists progressively and caps overshoot', () => {
  expect(edgeOffset(-30)).toBe(0);
  expect(edgeOffset(160)).toBeCloseTo(22.8, 1);
  expect(edgeOffset(9999)).toBeLessThanOrEqual(28);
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
it.each(['horizontal', 'reduced', 'middle', 'cancelled'])(
  'does not settle on %s',
  (scenario) => {
    reduced = scenario === 'reduced';
    if (scenario === 'middle') vi.stubGlobal('scrollY', 40);
    touch('touchstart', 10, 600);
    touch('touchmove', scenario === 'horizontal' ? 300 : 10, 500);
    touch(scenario === 'cancelled' ? 'touchcancel' : 'touchend', 0, 0);
    expect(target.animate).not.toHaveBeenCalled();
    expect(target.style.translate).toBe('');
  },
);

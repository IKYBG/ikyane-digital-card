import { describe, expect, it, vi } from 'vitest';
import { bindSwipe, completesSwipe, edgeTiming, atScrollStart } from './swipe';
import { returnMotion, sectionParent } from './route-motion';

describe('interactive navigation', () => {
  it('uses distance or a deliberate short flick, never a reversal or jitter', () => {
    expect(completesSwipe(45, 390, 1.3)).toBe(false);
    expect(completesSwipe(67, 390, 0.85)).toBe(true);
    expect(completesSwipe(90, 390, 0.03)).toBe(false);
    expect(completesSwipe(130, 390, 0)).toBe(true);
    expect(completesSwipe(176, 390, -0.6)).toBe(false);
  });
  it('coasts in the release direction without overshooting on short flings', () => {
    const slow = edgeTiming(220, 0);
    const flick = edgeTiming(220, 1.3);
    expect(flick.duration).toBeLessThan(slow.duration);
    expect(edgeTiming(200, -1)).toEqual(edgeTiming(200, 0));
    expect(edgeTiming(0, 20).duration).toBeGreaterThan(0);
    expect(edgeTiming(0, 20).easing).not.toContain('Infinity');
  });
  it('does not steal a scroll or a nested modal gesture', () => {
    const panel = {
      scrollTop: 0,
      parentElement: null,
      closest: () => null,
    } as unknown as HTMLElement;
    const target = {
      scrollTop: 44,
      parentElement: panel,
      closest: () => null,
    } as unknown as HTMLElement;
    expect(atScrollStart(target, panel)).toBe(false);
    target.scrollTop = 0;
    expect(atScrollStart(target, panel)).toBe(true);
    expect(
      atScrollStart(
        {
          scrollTop: 0,
          parentElement: panel,
          closest: () => panel,
        } as unknown as HTMLElement,
        panel,
      ),
    ).toBe(false);
  });
  it.each(['settings', 'analytics', 'links', 'editor', 'appearance', 'qr'])(
    'returns from %s to the opening surface',
    (section) => {
      const route = '/dashboard/' + section;
      for (const parent of ['/dashboard', '/dashboard/menu']) {
        expect(sectionParent(parent, route)).toBe(parent);
        expect(returnMotion(route, parent)).toBe('section');
        expect(returnMotion(parent, route)).toBeNull();
      }
    },
  );
  it('keeps auth handoff and dashboard entry independent', () => {
    expect(returnMotion('/dashboard/menu', '/dashboard')).toBe('avatar');
    expect(returnMotion('/login', '/dashboard')).toBeNull();
    expect(returnMotion('/signup', '/')).toBe('sheet');
    expect(returnMotion('/forgot-password', '/login')).toBe('recovery');
    expect(returnMotion('/dashboard', '/dashboard')).toBeNull();
  });
});
it.each([
  [40, 170, 15, true],
  [44, 155, 33, true],
  [45, 165, 10, true],
  [84, 165, 12, true],
  [98, 128, 28, true],
  [99, 165, 10, false],
  [184, 155, 12, false],
  [86, 14, 140, false],
  [86, -90, 8, false],
  [40, 14, 140, false],
])(
  'chooses the correct gesture from x=%i, dx=%i, dy=%i',
  (x, dx, dy, claimed) => {
    class Host extends EventTarget {
      closest() {
        return null;
      }
    }
    const host = new Host();
    vi.stubGlobal(
      'window',
      Object.assign(new EventTarget(), { innerWidth: 390 }),
    );
    vi.stubGlobal('Element', Host);
    const drag = { move: vi.fn(), end: vi.fn() };
    const dispose = bindSwipe(
      host as unknown as HTMLElement,
      'right',
      () => () => drag,
    );
    function send(type: string, offset: number, height: number) {
      const ev = new Event(type, { cancelable: true });
      Object.defineProperty(ev, 'touches', {
        value: [{ identifier: 1, clientX: x + offset, clientY: 240 + height }],
      });
      host.dispatchEvent(ev);
      return ev.defaultPrevented;
    }
    try {
      send('touchstart', 0, 0);
      expect(send('touchmove', 6, 7)).toBe(false);
      expect(send('touchmove', dx, dy)).toBe(claimed);
      send('touchend', dx, dy);
      expect(drag.end).toHaveBeenCalledTimes(claimed ? 1 : 0);
    } finally {
      dispose();
      vi.unstubAllGlobals();
    }
  },
);

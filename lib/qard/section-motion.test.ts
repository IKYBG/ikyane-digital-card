import { describe, expect, it, vi } from 'vitest';
import { sectionFrames, accountTarget } from './section-motion';
import { sectionTrail } from './route-motion';

describe('paired dashboard movement', () => {
  const home = '/dashboard';
  const menu = home + '/menu';
  const stats = home + '/analytics';
  const qr = home + '/qr';
  it('unwinds QR, then analytics, to the actual parent', () => {
    for (const start of [[home], [home, menu]]) {
      const detail = sectionTrail(start, stats);
      const child = sectionTrail(detail, qr);
      expect(child.at(-2)).toBe(stats);
      expect(sectionTrail(child, stats)).toEqual(detail);
      expect(sectionTrail(detail, start.at(-1)!)).toEqual(start);
    }
    expect(sectionTrail([], qr)).toEqual([home, menu, qr]);
    expect(sectionTrail([home, menu, stats], '/login')).toEqual([]);
  });
  it('finds the visible row after a direct visit without a stored origin', () => {
    vi.stubGlobal('innerHeight', 844);
    vi.stubGlobal('getComputedStyle', () => ({ scale: 'none' }));
    try {
      const row = (pathname: string, top: number) => ({
        pathname,
        getBoundingClientRect: () => ({
          top,
          left: 18,
          width: 354,
          height: 50,
        }),
      });
      const menuRoot = {
        querySelectorAll: (selector: string) =>
          selector === '.account-actions a[href]'
            ? [row('/dashboard/editor', 221), row(qr, 436), row(stats, -100)]
            : [],
      } as unknown as Element;
      expect(accountTarget(menuRoot, qr)?.top).toBe(436);
      expect(accountTarget(menuRoot, '/dashboard/editor')?.top).toBe(221);
      expect(accountTarget(menuRoot, stats)).toBeNull();
      expect(accountTarget(menuRoot, '/missing')).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });
  const view = { width: 390, height: 844, left: 0, top: 0 };
  it.each([
    { left: 19.5, top: 10, width: 44, height: 44 },
    { left: 326.5, top: 10, width: 44, height: 44 },
    { left: 20, top: 390, width: 350, height: 50 },
    { left: 18, top: 597, width: 354, height: 62 },
  ])('reverses the actual control at $left, $top', (box) => {
    const open = sectionFrames(box, view, false);
    const close = sectionFrames(box, view, true);
    const centre = [box.left + box.width / 2, box.top + box.height / 2];
    expect(open[0].transformOrigin).toBe(centre.map((x) => x + 'px').join(' '));
    for (const [i, frame] of close.entries()) {
      const reverse = open[open.length - 1 - i];
      expect(frame).toEqual({ ...reverse, offset: 1 - Number(reverse.offset) });
    }
    // Project the starting mask into screen coordinates after scaling.
    const [top, right, bottom, left] = String(open[0].clipPath)
      .match(/-?[\d.]+(?:e-?\d+)?(?=px)/g)!
      .map(Number);
    const [dx, dy, , scale] = String(open[0].transform)
      .match(/-?[\d.]+(?:e-?\d+)?(?=px|\))/g)!
      .map(Number);
    expect((right - left) * scale).toBeCloseTo(box.width);
    expect((bottom - top) * scale).toBeCloseTo(box.height);
    expect(centre[0] + (left - centre[0]) * scale + dx).toBeCloseTo(box.left);
    expect(centre[1] + (top - centre[1]) * scale + dy).toBeCloseTo(box.top);
    const interrupted = sectionFrames(box, view, true, 0.5);
    expect(interrupted[0].transform).toBe(
      open.find((f) => f.offset === 0.5)?.transform,
    );
    expect(interrupted.at(-1)).toEqual(close.at(-1));
  });
});

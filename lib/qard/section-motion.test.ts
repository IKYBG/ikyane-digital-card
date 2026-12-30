import { describe, expect, it, vi } from 'vitest';
import {
  homeShortcut,
  sectionPose,
  sectionTravel,
  shortcutFrames,
} from './section-motion';
import { sectionTrail } from './route-motion';

describe('paired dashboard movement', () => {
  const home = '/dashboard';
  const menu = home + '/menu';
  const friends = home + '/friends';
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
  it.each([320, 375, 390, 430])(
    'slides on the same axis in both directions at %ipx',
    (width) => {
      const open = sectionTravel(width, true);
      const back = sectionTravel(width, false);
      expect(open.from).toEqual(back.to);
      expect(open.to).toEqual(back.from);
      expect(open.from.front).toBe(`translate3d(${width}px,0,0)`);
      expect(open.to.front).toBe('translate3d(0px,0,0)');
      expect(open.from.back).toBe('translate3d(0px,0,0)');
      expect(open.to.back).toBe(`translate3d(${-width * 0.28}px,0,0)`);
    },
  );
  it.each([0.05, 0.5, 0.9])(
    'starts an interrupted pop at the current position (%f)',
    (progress) => {
      const close = sectionTravel(390, false, progress);
      expect(close.from).toEqual(sectionPose(390 * (1 - progress), 390));
      expect(close.to).toEqual(sectionPose(390, 390));
      expect(close.duration).toBeLessThan(sectionTravel(390, false).duration);
    },
  );
  it('only expands a visible round home shortcut, never an account row', () => {
    vi.stubGlobal('innerHeight', 844);
    vi.stubGlobal('getComputedStyle', () => ({ scale: '1.1' }));
    try {
      const node = {
        getBoundingClientRect: () => ({
          left: 18,
          top: 28,
          width: 44,
          height: 44,
        }),
      };
      const root = {
        querySelector: (sel: string) =>
          sel.startsWith('.card-home header .card-round') ? node : null,
      } as unknown as Element;
      for (const path of [menu, friends])
        expect(homeShortcut(root, path)).toEqual({
          left: 20,
          top: 30,
          width: 40,
          height: 40,
        });
      expect(homeShortcut(root, stats)).toBeNull();
      expect(homeShortcut(root, qr)).toBeNull();
      expect(
        homeShortcut(
          { querySelector: () => null } as unknown as Element,
          friends,
        ),
      ).toBeNull();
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
    const open = shortcutFrames(box, view, false);
    const close = shortcutFrames(box, view, true);
    const centre = [box.left + box.width / 2, box.top + box.height / 2];
    expect(open[0].transformOrigin).toBe(centre.map((x) => x + 'px').join(' '));
    for (const [i, frame] of close.entries()) {
      const reverse = open[open.length - 1 - i];
      expect(frame).toEqual({ ...reverse, offset: 1 - Number(reverse.offset) });
    }
    expect(open[0].clipPath).toBe(
      `inset(${box.top}px calc(100% - ${box.left + box.width}px) calc(100% - ${box.top + box.height}px) ${box.left}px round ${box.height / 2}px)`,
    );
    expect(open.every((f) => f.transform === 'translate3d(0px,0,0)')).toBe(
      true,
    );
    const interrupted = shortcutFrames(box, view, true, 0.5);
    expect(interrupted[0].offset).toBe(0);
    expect(interrupted.at(-1)).toEqual(close.at(-1));
    const dragged = shortcutFrames(box, view, true, 1, 152);
    expect(dragged[0].transform).toBe('translate3d(152px,0,0)');
    expect(dragged.at(-1)).toEqual(close.at(-1));
  });
});

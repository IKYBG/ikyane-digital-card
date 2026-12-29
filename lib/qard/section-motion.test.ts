import { describe, expect, it } from 'vitest';
import { sectionPose, sectionTravel } from './section-motion';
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
});

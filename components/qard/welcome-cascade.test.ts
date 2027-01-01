import { expect, it } from 'vitest';
import { cascadePose } from './welcome-cascade';

it('cycles in either direction without changing which card is on top', () => {
  for (let step = -12; step <= 12; step++) {
    const active = ((step % 3) + 3) % 3;
    expect(cascadePose(active, step)).toEqual({
      transform: 'none',
      zIndex: 4,
      opacity: 0,
    });
    expect(cascadePose((active + 1) % 3, step).opacity).toBeCloseTo(0.17);
    expect(cascadePose((active + 2) % 3, step).opacity).toBeCloseTo(0.29);
  }
});
it('keeps distinct drawing layers throughout a drag and swaps out of sight', () => {
  for (let i = 0; i <= 100; i++) {
    const poses = [0, 1, 2].map((n) => cascadePose(n, i / 100));
    expect(new Set(poses.map((p) => p.zIndex)).size).toBe(3);
    if (i !== 59 && i < 100) expect(poses[0].zIndex).toBe(i < 59 ? 4 : 1);
    if (i === 59) expect(poses[0].transform).toContain('min(-152.');
  }
});

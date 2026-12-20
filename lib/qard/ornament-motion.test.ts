import { describe, expect, it } from 'vitest';
import { ornaments } from './ornaments';
import { loadTrace } from './ornament-traces';
import { bendContour, ornamentGestures } from './ornament-motion';

describe('vector ornament movement', () => {
  it('keeps every reference contour interpolable and bounds its displacement', async () => {
    for (const { id } of ornaments) {
      if (id === 'none') continue;
      const trace = await loadTrace(id);
      const gesture = ornamentGestures[id];
      for (const path of [trace.outline]) {
        const bent = bendContour(path, gesture.amplitude, gesture.phase);
        expect(bent.match(/[MLCZ]/g)).toEqual(path.match(/[MLCZ]/g));
        const before = path.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
        const after = bent.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
        expect(after).toHaveLength(before.length);
        expect(
          after.every(
            (n, i) =>
              Number.isFinite(n) &&
              Math.abs(n - before[i]) <= gesture.amplitude + 0.01,
          ),
        ).toBe(true);
        expect(after.some((n, i) => Math.abs(n - before[i]) > 0.5)).toBe(true);
      }
    }
  });
  it('moves matching points in connected contours together', () => {
    const a = bendContour('M0 50L4 60Z', 5, 0.4);
    const b = bendContour('M0 50L9 70Z', 5, 0.4);
    expect(a.split('L')[0]).toBe(b.split('L')[0]);
  });
});

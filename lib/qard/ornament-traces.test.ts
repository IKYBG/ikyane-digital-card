import { describe, expect, it } from 'vitest';
import { ornaments } from './ornaments';
import { cachedTrace, loadTrace } from './ornament-traces';

describe('reference frame assets', () => {
  it('loads every selectable frame, including after switching away and back', async () => {
    for (const { id } of ornaments) {
      if (id === 'none') continue;
      const trace = await loadTrace(id);
      expect(trace.geometry).toBe('continuous-silhouette-v3');
      for (const path of [trace.outline]) {
        expect(path.length).toBeGreaterThan(100);
        expect(path).toMatch(/^[MLCZ\d.\s-]+$/);
      }
      expect(cachedTrace(id)).toBe(trace);
      expect(await loadTrace(id)).toBe(trace);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { particleImageFit, particleImageQuality } from './particle-image';

describe('particle photograph art direction', () => {
  it('samples exactly the centre crop used by a desktop cover image', () => {
    expect(particleImageFit(700, 900, 2400, 1350)).toEqual([0.4375, 1]);
  });
  it('keeps the entire mobile extension without stretching it', () => {
    expect(particleImageFit(390, 292.5, 1920, 1440, 'contain')).toEqual([1, 1]);
  });
  it('handles letterboxing with out-of-image UVs instead of smearing edges', () => {
    expect(particleImageFit(400, 400, 800, 400, 'contain')).toEqual([1, 2]);
  });
  it('caps work on touch and economical devices regardless of viewport area', () => {
    expect(particleImageQuality(1920, 1080, false, 16).count).toBe(500_000);
    expect(particleImageQuality(1920, 1080, true, 8).count).toBe(220_000);
    expect(particleImageQuality(1920, 1080, false, 4)).toEqual({
      count: 120_000,
      dpr: 1.5,
      fps: 30,
    });
    expect(particleImageQuality(390, 292.5, true, 8).count).toBe(171_113);
  });
});

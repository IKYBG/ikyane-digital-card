import { describe, expect, it } from 'vitest';
import { DEFAULT_BANNER_PALETTE, paletteFromPixels } from './banner-palette';

describe('banner palette', () => {
  it('uses the dominant banner color instead of averaging the whole image', () => {
    const palette = paletteFromPixels(
      new Uint8ClampedArray([
        80, 10, 20, 255, 80, 10, 20, 255, 80, 10, 20, 255, 30, 70, 180, 255,
        255, 255, 255, 255, 0, 0, 0, 255,
      ]),
    );
    const channels = (hex: string) =>
      [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const base = channels(palette.base);
    expect(base[0]).toBeGreaterThan(base[1]);
    expect(base[0]).toBeGreaterThan(base[2]);
    expect(channels(palette.light).every((v, i) => v > base[i])).toBe(true);
    expect(
      channels(palette.glow).every((v, i) => v > channels(palette.light)[i]),
    ).toBe(true);
  });
  it('keeps monochrome banners neutral', () => {
    const palette = paletteFromPixels(new Uint8ClampedArray([60, 60, 60, 255]));
    expect(palette.base.slice(1, 3)).toBe(palette.base.slice(3, 5));
    expect(palette.base.slice(3, 5)).toBe(palette.base.slice(5, 7));
  });
  it('falls back for transparent or empty images', () => {
    expect(paletteFromPixels(new Uint8ClampedArray([180, 20, 30, 0]))).toEqual(
      DEFAULT_BANNER_PALETTE,
    );
    expect(paletteFromPixels(new Uint8ClampedArray())).toEqual(
      DEFAULT_BANNER_PALETTE,
    );
  });
});

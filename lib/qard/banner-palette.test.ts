import { describe, expect, it } from 'vitest';
import { bannerHue, bannerTokens } from './banner-palette';
import { contrastRatio } from './qr';

function hex(hsl: string) {
  const [h, percentS, percentL] = hsl.match(/[\d.]+/g)!.map(Number);
  const s = percentS / 100,
    l = percentL / 100;
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
      .toString(16)
      .padStart(2, '0');
  };
  return '#' + channel(0) + channel(8) + channel(4);
}

describe('banner palette', () => {
  it('keeps the original palette for neutral or transparent imagery', () => {
    expect(bannerHue([128, 128, 128, 255, 255, 0, 0, 0])).toBeNull();
  });
  it('ignores white highlights and black shadows in favour of chromatic midtones', () => {
    expect(
      bannerHue([255, 255, 255, 255, 0, 0, 0, 255, 180, 40, 180, 255]),
    ).toBe(300);
  });
  it('chooses the dominant hue instead of averaging opposing colours', () => {
    expect(
      bannerHue([40, 90, 190, 255, 40, 90, 190, 255, 190, 90, 40, 255]),
    ).toBe(225);
  });
  it('keeps accents readable without changing surface or text tokens', () => {
    for (let h = 0; h < 360; h += 15) {
      const tokens = bannerTokens(h);
      expect(
        contrastRatio(hex(tokens['--q-personal-backdrop']), '#ffffff'),
      ).toBeGreaterThanOrEqual(7);
      expect(
        contrastRatio(hex(tokens['--q-personal-scene-color']), '#ffffff'),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(hex(tokens['--q-personal-card-ink']), '#f7f9fc'),
      ).toBeGreaterThanOrEqual(7);
      expect(tokens).not.toHaveProperty('--q-cream');
      expect(tokens).not.toHaveProperty('--q-ink');
      expect(
        Object.keys(tokens).every((key) => key.startsWith('--q-personal-')),
      ).toBe(true);
      expect(
        contrastRatio(hex(tokens['--q-personal-accent']), '#ffffff'),
      ).toBeGreaterThanOrEqual(7);
      expect(
        contrastRatio(
          hex(tokens['--q-personal-accent']),
          hex(tokens['--q-personal-accent-soft']),
        ),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });
});

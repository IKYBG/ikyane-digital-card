import { describe, expect, it } from 'vitest';
import {
  bannerColour,
  bannerHue,
  bannerTokens,
  neutralBanner,
} from './banner-palette';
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
  it('does not tint the glass from transparent pixels or black and white banners', () => {
    expect(bannerColour([250, 40, 100, 0])).toBeNull();
    for (const value of [0, 128, 255]) {
      const colour = bannerColour([value, value, value, 255, 255, 0, 0, 0]);
      expect(colour).toEqual(neutralBanner);
      const tokens = bannerTokens(colour!);
      for (const key of [
        'accent',
        'accent-soft',
        'accent-border',
        'scene-deep',
        'card-ink',
        'card-pearl',
        'ornament-colour',
        'portrait-left',
        'portrait-right',
      ]) {
        expect(tokens['--q-personal-' + key]).toContain(' 0.00% ');
      }
    }
  });

  it('tints the contact grip from the banner while keeping its arrow legible', () => {
    for (let hue = 0; hue < 360; hue += 5) {
      for (const glare of [0, 0.5, 1]) {
        const tokens = bannerTokens({
          hue,
          saturation: 1,
          lightness: 0.5,
          glare,
        });
        const grip = tokens['--q-personal-card-pearl'];
        expect(Number(grip.match(/[\d.]+/)![0])).toBe(hue);
        expect(
          contrastRatio(hex(grip), hex(tokens['--q-personal-backdrop'])),
        ).toBeGreaterThan(7);
      }
    }
  });

  it('places the two reflected colours on their own sides of the portrait', () => {
    const sky = [64, 64, 192, 255];
    const clay = [192, 96, 64, 255];
    const read = (row: number[]) =>
      bannerTokens(bannerColour([...row, ...row], 4)!);
    const normal = read([...sky, ...clay, ...clay, ...clay]);
    const reflected = read([...clay, ...clay, ...clay, ...sky]);
    expect(normal['--q-personal-portrait-left']).toContain('240.00 ');
    expect(normal['--q-personal-portrait-right']).toContain('15.00 ');
    expect(reflected['--q-personal-portrait-left']).toContain('15.00 ');
    expect(reflected['--q-personal-portrait-right']).toContain('240.00 ');
    expect(normal['--q-personal-ornament-colour']).toEqual(
      reflected['--q-personal-ornament-colour'],
    );
  });

  it('limits vivid portrait light and ignores an isolated opposing pixel', () => {
    const row = Array.from({ length: 20 }, () => [0, 0, 255, 255]).flat();
    const tokens = bannerTokens(bannerColour([...row, 255, 0, 0, 255], 21)!);
    for (const side of ['left', 'right']) {
      expect(tokens['--q-personal-portrait-' + side]).toContain(
        '240.00 68.00%',
      );
    }
  });

  it('keeps large fluorescent areas off the background and limits the portrait reflection', () => {
    for (const rgb of [
      [255, 255, 0],
      [0, 255, 0],
      [0, 255, 255],
    ]) {
      const sample = bannerColour([...rgb, 255])!;
      const tokens = bannerTokens(sample);
      const hsl = (key: string) =>
        tokens['--q-personal-' + key].match(/[\d.]+/g)!.map(Number);
      expect(hsl('backdrop')[1]).toBeLessThan(3);
      expect(hsl('ambient-glow')[1]).toBeLessThan(3);
      expect(hsl('card-pearl')[1]).toBeLessThan(4);
      for (const side of ['portrait-left', 'portrait-right']) {
        const [hue, saturation, lightness] = hsl(side);
        expect(Math.abs(hue - sample.hue)).toBeLessThanOrEqual(14);
        expect(saturation).toBeGreaterThan(10);
        expect(saturation).toBeLessThan(24);
        expect(lightness).toBeLessThan(45);
      }
    }
  });

  it('softens a growing neon area gradually and keeps ordinary pictures unchanged', () => {
    const yellow = [255, 255, 0, 255];
    const grey = [100, 100, 100, 255];
    const glare = (count: number) =>
      bannerColour(
        Array.from({ length: 100 }, (_, i) =>
          i < count ? yellow : grey,
        ).flat(),
        10,
      )!.glare ?? 0;
    expect(glare(15)).toBe(0);
    expect(glare(50)).toBeGreaterThan(0);
    expect(glare(50)).toBeLessThan(glare(80));
    expect(glare(80)).toBeLessThan(glare(100));
    expect(
      bannerColour([192, 96, 64, 255, 64, 64, 192, 255])!.glare,
    ).toBeUndefined();
  });

  it('uses a substantial second banner hue for a separate cloud without changing the existing scene palette', () => {
    const blue = [30, 60, 170, 255];
    const orange = [170, 60, 30, 255];
    const colour = bannerColour([...blue, ...blue, ...blue, ...orange])!;
    expect(colour.secondary).toBeUndefined();
    expect(colour.ambientSecondary?.hue).toBeCloseTo(12.86, 1);
    const tokens = bannerTokens(colour);
    expect(tokens['--q-personal-ambient-secondary']).toContain('12.86');
    expect(tokens['--q-personal-ambient-secondary']).not.toEqual(
      tokens['--q-personal-ambient-glow'],
    );
    expect(
      bannerColour([
        ...Array.from({ length: 20 }, () => blue).flat(),
        ...orange,
      ])?.ambientSecondary,
    ).toBeUndefined();
  });
  it('differentiates monochrome clouds by saturation and lightness without inventing another hue', () => {
    for (const pixels of [
      [180, 40, 50, 255],
      [100, 100, 100, 255],
    ]) {
      const colour = bannerColour(pixels)!;
      const tokens = bannerTokens(colour);
      const clouds = [
        '--q-personal-ambient-glow',
        '--q-personal-ambient-secondary',
        '--q-personal-ambient-tertiary',
      ].map((key) => tokens[key]);
      expect(new Set(clouds).size).toBe(3);
      expect(
        clouds.every(
          (value) =>
            Math.abs(Number(value.match(/[\d.]+/)![0]) - colour.hue) < 0.01,
        ),
      ).toBe(true);
      if (!colour.saturation)
        expect(clouds.every((value) => value.includes('0.00%'))).toBe(true);
    }
  });
  it('keeps white text readable over every cloud even with contrasting banner colours', () => {
    for (let hue = 0; hue < 360; hue += 15) {
      const tokens = bannerTokens({
        hue,
        saturation: 0.9,
        lightness: 0.4,
        ambientSecondary: {
          hue: (hue + 150) % 360,
          saturation: 0.8,
          lightness: 0.6,
        },
      });
      for (const key of [
        '--q-personal-ambient-glow',
        '--q-personal-ambient-secondary',
        '--q-personal-ambient-tertiary',
      ]) {
        expect(
          contrastRatio(hex(tokens[key]), '#ffffff'),
        ).toBeGreaterThanOrEqual(5);
      }
    }
  });
  it('derives ambient light from the same banner hue with increasing lightness', () => {
    for (const hue of [0, 130, 225, 300]) {
      const tokens = bannerTokens(hue);
      const values = [
        '--q-personal-backdrop',
        '--q-personal-ambient-light',
        '--q-personal-ambient-glow',
      ].map((key) => tokens[key].match(/[\d.]+/g)!.map(Number));
      expect(values.every(([h]) => h === hue)).toBe(true);
      expect(values[1][2]).toBeGreaterThan(values[0][2]);
      expect(values[2][2]).toBeGreaterThan(values[1][2]);
    }
    expect(
      bannerTokens({ hue: 0, saturation: 0, lightness: 0.5 })[
        '--q-personal-ambient-light'
      ],
    ).toContain('0.00%');
  });
  it('keeps animated clouds distinct from the base and white headings readable', () => {
    for (let hue = 0; hue < 360; hue += 15) {
      const tokens = bannerTokens(hue);
      const glow = tokens['--q-personal-ambient-glow'];
      expect(contrastRatio(hex(glow), '#ffffff')).toBeGreaterThanOrEqual(5);
      const lightness = glow.match(/[\d.]+/g)!.map(Number)[2];
      expect(lightness).toBeGreaterThanOrEqual(30);
    }
  });
  it('uses a substantial neighbouring banner hue for the atmosphere', () => {
    const blue = [30, 60, 170, 255];
    const cyan = [30, 170, 160, 255];
    const colour = bannerColour([...blue, ...blue, ...blue, ...cyan])!;
    expect(colour.secondary?.hue).toBeCloseTo(175.71, 1);
    expect(bannerTokens(colour)['--q-personal-scene-light']).toContain(
      '175.71',
    );
  });
  it('does not invent companion hues from tiny accents or opposing colours', () => {
    const blue = [30, 60, 170, 255];
    const dominant = Array.from({ length: 20 }, () => blue).flat();
    expect(
      bannerColour([...dominant, 30, 170, 160, 255])?.secondary,
    ).toBeUndefined();
    expect(
      bannerColour([...blue, ...blue, 170, 60, 30, 255])?.secondary,
    ).toBeUndefined();
    const neutral = bannerTokens(bannerColour([100, 100, 100, 255])!);
    expect(neutral['--q-personal-scene-light']).toContain('0.00%');
    expect(neutral['--q-personal-scene-deep']).toContain('0.00%');
  });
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
  it('preserves the photographed hue and differentiates muted and vivid banners', () => {
    const muted = bannerColour([70, 100, 75, 255])!;
    const vivid = bannerColour([20, 150, 42, 255])!;
    expect(muted.hue).toBeCloseTo(130);
    expect(muted.saturation).toBeLessThan(vivid.saturation);
    expect(bannerTokens(muted)['--q-personal-ornament-colour']).not.toEqual(
      bannerTokens(vivid)['--q-personal-ornament-colour'],
    );
    const [hue, saturation] = bannerTokens(muted)
      ['--q-personal-ornament-colour'].match(/[\d.]+/g)!
      .map(Number);
    expect(hue).toBeCloseTo(130);
    expect(saturation).toBeLessThan(20);
  });
  it('resets coloured imagery to neutral and handles red across the hue boundary', () => {
    expect(bannerColour([100, 100, 100, 255])?.saturation).toBe(0);
    expect(bannerColour([255, 0, 0, 0])).toBeNull();
    const red = bannerColour([190, 40, 45, 255, 190, 45, 40, 255])!;
    expect(Math.min(red.hue, 360 - red.hue)).toBeLessThan(2);
    expect(
      bannerTokens(bannerColour([100, 100, 100, 255])!)[
        '--q-personal-ornament-colour'
      ],
    ).toContain('0.00%');
  });
  it('keeps red metal saturated even when a banner is mostly black', () => {
    const pixels = [
      ...Array.from({ length: 90 }, () => [8, 5, 5, 255]).flat(),
      ...Array.from({ length: 10 }, () => [220, 12, 16, 255]).flat(),
    ];
    const colour = bannerColour(pixels)!;
    const tokens = bannerTokens(colour);
    const metal = tokens['--q-personal-ornament-colour']
      .match(/[\d.]+/g)!
      .map(Number);
    const background = tokens['--q-personal-scene-color']
      .match(/[\d.]+/g)!
      .map(Number);
    expect(Math.min(metal[0], 360 - metal[0])).toBeLessThan(3);
    expect(metal[1]).toBeGreaterThan(80);
    expect(background[1]).toBeLessThan(25);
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

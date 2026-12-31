import { contrastRatio } from './qr';

export type BannerColour = {
  hue: number;
  ornamentSaturation?: number;
  saturation: number;
  lightness: number;
  secondary?: { hue: number; saturation: number; lightness: number };
  ambientSecondary?: { hue: number; saturation: number; lightness: number };
  reflection?: [string, string, string];
};

// Project three soft bands from the visible crop onto the glass. Reuse the
// small palette readback instead of blurring another full-size image on iOS.
export function bannerReflection(
  pixels: ArrayLike<number>,
  size: number,
): NonNullable<BannerColour['reflection']> {
  const band = (column: number) => {
    let red = 0,
      green = 0,
      blue = 0,
      count = 0;
    for (let y = Math.floor(size * 0.4); y < size * 0.72; y++) {
      for (
        let x = Math.floor((column * size) / 3);
        x < Math.floor(((column + 1) * size) / 3);
        x++
      ) {
        const i = (y * size + x) * 4;
        if (pixels[i + 3] < 180) continue;
        red += pixels[i];
        green += pixels[i + 1];
        blue += pixels[i + 2];
        count++;
      }
    }
    return count
      ? `rgb(${Math.round(red / count)} ${Math.round(green / count)} ${Math.round(blue / count)})`
      : 'transparent';
  };
  return [band(0), band(1), band(2)];
}

/** Sample actual midtones, preserving their saturation instead of inventing a neon palette. */
export function bannerColour(pixels: ArrayLike<number>): BannerColour | null {
  const buckets = Array.from({ length: 24 }, () => 0);
  const samples: Array<BannerColour & { weight: number }> = [];
  let visible = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3] < 180) continue;
    visible++;
    const r = pixels[i] / 255,
      g = pixels[i + 1] / 255,
      b = pixels[i + 2] / 255;
    const max = Math.max(r, g, b),
      min = Math.min(r, g, b),
      delta = max - min;
    const lightness = (max + min) / 2;
    if (delta < 0.035 || lightness < 0.12 || lightness > 0.9) continue;
    let hue =
      max === r
        ? (g - b) / delta
        : max === g
          ? (b - r) / delta + 2
          : (r - g) / delta + 4;
    hue = (hue * 60 + 360) % 360;
    const saturation = delta / (1 - Math.abs(2 * lightness - 1));
    const weight = Math.sqrt(delta) * (1 - Math.abs(lightness - 0.5));
    buckets[Math.round(hue / 15) % 24] += weight;
    samples.push({ hue, saturation, lightness, weight });
  }
  if (!visible) return null;
  if (!samples.length) return { hue: 0, saturation: 0, lightness: 0.5 };
  const dominant = buckets.indexOf(Math.max(...buckets)) * 15;
  let sum = 0,
    offset = 0,
    saturation = 0,
    lightness = 0;
  for (const sample of samples) {
    const distance = ((sample.hue - dominant + 540) % 360) - 180;
    if (Math.abs(distance) > 30) continue;
    sum += sample.weight;
    offset += distance * sample.weight;
    saturation += sample.saturation * sample.weight;
    lightness += sample.lightness * sample.weight;
  }
  // Sparse coloured details must not turn a mostly neutral photo into a vivid theme.
  const coverage = Math.min(1, samples.length / visible / 0.35);
  // Use a neighbouring hue actually present in the photo, never a synthetic
  // complementary colour. Tiny accents cannot dominate the atmosphere.
  const companion = buckets.reduce((best, weight, index) => {
    const distance = Math.abs(((index * 15 - dominant + 540) % 360) - 180);
    return distance >= 30 && distance <= 75 && weight > (buckets[best] || 0)
      ? index
      : best;
  }, -1);
  const neighbours =
    companion >= 0 && buckets[companion] >= Math.max(...buckets) * 0.15
      ? samples.filter(
          (sample) =>
            Math.abs(((sample.hue - companion * 15 + 540) % 360) - 180) <= 15,
        )
      : [];
  const neighbourWeight = neighbours.reduce(
    (total, sample) => total + sample.weight,
    0,
  );
  const secondary =
    neighbourWeight > 0
      ? {
          hue:
            (companion * 15 +
              neighbours.reduce(
                (total, sample) =>
                  total +
                  (((sample.hue - companion * 15 + 540) % 360) - 180) *
                    sample.weight,
                0,
              ) /
                neighbourWeight +
              360) %
            360,
          saturation:
            (neighbours.reduce(
              (total, sample) => total + sample.saturation * sample.weight,
              0,
            ) /
              neighbourWeight) *
            coverage,
          lightness:
            neighbours.reduce(
              (total, sample) => total + sample.lightness * sample.weight,
              0,
            ) / neighbourWeight,
        }
      : undefined;
  // The moving background may use a genuinely different banner colour, even
  // an opposing hue. Keep the existing neighbouring scene/accent palette intact.
  const ambientBucket = buckets.reduce((best, weight, index) => {
    const distance = Math.abs(((index * 15 - dominant + 540) % 360) - 180);
    return distance >= 30 && weight > (buckets[best] || 0) ? index : best;
  }, -1);
  const ambientSamples =
    ambientBucket >= 0 && buckets[ambientBucket] >= Math.max(...buckets) * 0.2
      ? samples.filter(
          (entry) =>
            Math.abs(((entry.hue - ambientBucket * 15 + 540) % 360) - 180) <=
            15,
        )
      : [];
  const ambientWeight = ambientSamples.reduce(
    (total, entry) => total + entry.weight,
    0,
  );
  const ambientSecondary =
    ambientWeight > 0 && ambientSamples.length / visible >= 0.06
      ? {
          hue:
            (ambientBucket * 15 +
              ambientSamples.reduce(
                (total, entry) =>
                  total +
                  (((entry.hue - ambientBucket * 15 + 540) % 360) - 180) *
                    entry.weight,
                0,
              ) /
                ambientWeight +
              360) %
            360,
          saturation:
            (ambientSamples.reduce(
              (total, entry) => total + entry.saturation * entry.weight,
              0,
            ) /
              ambientWeight) *
            coverage,
          lightness:
            ambientSamples.reduce(
              (total, entry) => total + entry.lightness * entry.weight,
              0,
            ) / ambientWeight,
        }
      : undefined;
  return {
    hue: (dominant + offset / sum + 360) % 360,
    saturation: (saturation / sum) * coverage,
    ornamentSaturation: saturation / sum,
    lightness: lightness / sum,
    ...(secondary ? { secondary } : {}),
    ...(ambientSecondary ? { ambientSecondary } : {}),
  };
}

export function bannerHue(pixels: ArrayLike<number>): number | null {
  const colour = bannerColour(pixels);
  return colour && colour.saturation > 0
    ? (Math.round(colour.hue / 15) * 15) % 360
    : null;
}

export const neutralBanner: BannerColour = {
  hue: 0,
  saturation: 0,
  lightness: 0.5,
};

export function bannerTokens(
  colour: BannerColour | number,
): Record<string, string> {
  const sample: BannerColour =
    typeof colour === 'number'
      ? { hue: colour, saturation: 0.6, lightness: 0.4 }
      : colour;
  const h = ((sample.hue % 360) + 360) % 360;
  const s = Math.max(0, Math.min(1, sample.saturation)) * 100;
  const metalS =
    Math.max(0, Math.min(1, sample.ornamentSaturation ?? sample.saturation)) *
    100;
  const l = Math.max(35, Math.min(50, sample.lightness * 100));
  const hsl = (saturation: number, lightness: number) =>
    `hsl(${h.toFixed(2)} ${saturation.toFixed(2)}% ${lightness.toFixed(2)}%)`;
  const companion = sample.secondary ?? sample;
  const sceneLight = `hsl(${companion.hue.toFixed(2)} ${Math.min(56, companion.saturation * 76).toFixed(2)}% 39%)`;
  const ambientSaturation = Math.min(48, s * 0.7);
  const ambientHex = (
    lightness: number,
    hue = h,
    saturation = ambientSaturation,
  ) => {
    const light = lightness / 100;
    const a = (saturation / 100) * Math.min(light, 1 - light);
    const channel = (n: number) => {
      const k = (n + hue / 30) % 12;
      return Math.round(
        255 * (light - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))),
      )
        .toString(16)
        .padStart(2, '0');
    };
    return '#' + channel(0) + channel(8) + channel(4);
  };
  // Make the clouds visible, while retaining readable white dashboard headings
  // even directly over the brightest area (including yellow/green banners).
  let ambientGlow = 54;
  while (
    ambientGlow > 24 &&
    contrastRatio(ambientHex(ambientGlow), '#ffffff') < 5
  ) {
    ambientGlow -= 1;
  }
  const ambientCompanion = sample.ambientSecondary ?? sample.secondary;
  const readableAmbient = (hue: number, saturation: number, target: number) => {
    let lightness = target;
    while (
      lightness > 24 &&
      contrastRatio(ambientHex(lightness, hue, saturation), '#ffffff') < 5
    ) {
      lightness -= 1;
    }
    return `hsl(${hue.toFixed(2)} ${saturation.toFixed(2)}% ${lightness.toFixed(2)}%)`;
  };
  // A monochrome banner gets a softer tint of its own hue, never a made-up hue.
  const secondaryAmbient = readableAmbient(
    ambientCompanion ? ((ambientCompanion.hue % 360) + 360) % 360 : h,
    ambientCompanion
      ? Math.min(48, Math.max(0, ambientCompanion.saturation) * 70)
      : Math.min(20, s * 0.25),
    ambientCompanion ? 54 : ambientGlow - 3,
  );
  const tertiaryAmbient = readableAmbient(
    h,
    Math.min(65, s * 0.9),
    ambientGlow - 7,
  );
  return {
    '--q-personal-reflection': sample.reflection
      ? `linear-gradient(90deg, ${sample.reflection.join(', ')})`
      : 'none',
    '--q-personal-ornament-colour': hsl(
      Math.min(90, metalS * 0.95),
      Math.max(46, l),
    ),
    '--q-personal-ornament-shade': hsl(Math.min(75, metalS * 0.8), 27),
    '--q-personal-scene-color': hsl(Math.min(52, s * 0.72), 26),
    '--q-personal-scene-light': sceneLight,
    '--q-personal-scene-deep': hsl(Math.min(50, s * 0.68), 15),
    '--q-personal-card-ink': hsl(Math.min(35, s * 0.5), 17),
    '--q-personal-backdrop': hsl(Math.min(48, s * 0.7), 20),
    '--q-personal-ambient-light': hsl(
      ambientSaturation,
      20 + (ambientGlow - 20) * 0.55,
    ),
    '--q-personal-ambient-glow': hsl(ambientSaturation, ambientGlow),
    '--q-personal-ambient-secondary': secondaryAmbient,
    '--q-personal-ambient-tertiary': tertiaryAmbient,
    '--q-personal-accent': hsl(Math.min(42, s * 0.65), 24),
    '--q-personal-accent-soft': hsl(Math.min(26, s * 0.4), 94),
    '--q-personal-accent-border': hsl(Math.min(28, s * 0.45), 67),
  };
}

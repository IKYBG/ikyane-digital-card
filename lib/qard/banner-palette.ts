import { contrastRatio } from './qr';

export type BannerColour = {
  hue: number;
  ornamentSaturation?: number;
  saturation: number;
  lightness: number;
  secondary?: { hue: number; saturation: number; lightness: number };
  ambientSecondary?: { hue: number; saturation: number; lightness: number };
  ambientOnRight?: boolean;
  glare?: number;
};

const unit = (value: number) => Math.min(1, Math.max(0, value));

/** Sample actual midtones, preserving their saturation instead of inventing a neon palette. */
export function bannerColour(
  pixels: ArrayLike<number>,
  rowWidth?: number,
): BannerColour | null {
  const buckets = Array.from({ length: 24 }, () => 0);
  const samples: Array<BannerColour & { weight: number; x: number }> = [];
  let visible = 0;
  let vividArea = 0;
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
    // HSL gives pure blue and yellow identical lightness. Weight bright,
    // high-chroma areas by perceived brightness in the same sampling pass.
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    vividArea += unit((delta - 0.5) / 0.4) * (0.18 + 0.82 * luma);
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
    const x = rowWidth ? ((i / 4) % rowWidth) / rowWidth : 0;
    samples.push({ hue, saturation, lightness, weight, x });
  }
  if (!visible) return null;
  if (!samples.length) return { hue: 0, saturation: 0, lightness: 0.5 };
  const dominant = buckets.indexOf(Math.max(...buckets)) * 15;
  let sum = 0,
    horizontal = 0,
    offset = 0,
    saturation = 0,
    lightness = 0;
  for (const sample of samples) {
    const distance = ((sample.hue - dominant + 540) % 360) - 180;
    if (Math.abs(distance) > 30) continue;
    sum += sample.weight;
    horizontal += sample.x * sample.weight;
    offset += distance * sample.weight;
    saturation += sample.saturation * sample.weight;
    lightness += sample.lightness * sample.weight;
  }
  // Sparse coloured details must not turn a mostly neutral photo into a vivid theme.
  const coverage = Math.min(1, samples.length / visible / 0.35);
  // A small neon sign in a photo must not mute the whole card.
  const glare = unit((vividArea / visible - 0.25) / 0.51);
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
  // Keep the side of each colour in a two-tone photo. Reuse the same tiny
  // sample as the frame, without reading the full-size image during a turn.
  const ambientX = ambientSamples.reduce(
    (total, entry) => total + entry.x * entry.weight,
    0,
  );
  return {
    hue: (dominant + offset / sum + 360) % 360,
    saturation: (saturation / sum) * coverage,
    ornamentSaturation: saturation / sum,
    lightness: lightness / sum,
    ...(glare ? { glare } : {}),
    ...(secondary ? { secondary } : {}),
    ...(ambientSecondary ? { ambientSecondary } : {}),
    ...(ambientSecondary && rowWidth
      ? { ambientOnRight: ambientX / ambientWeight > horizontal / sum }
      : {}),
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
  // Separate broad surfaces from local reflections. A luminous, flat banner
  // needs much less colour in the room than along the edge of the portrait.
  const glare = unit(sample.glare ?? 0);
  const wash = 1 - 0.98 * glare;
  const s = unit(sample.saturation) * 100 * wash;
  const metalS =
    unit(sample.ornamentSaturation ?? sample.saturation) *
    100 *
    (1 - 0.5 * glare);
  const l = Math.max(35, Math.min(50, sample.lightness * 100));
  const hsl = (saturation: number, lightness: number) =>
    `hsl(${h.toFixed(2)} ${saturation.toFixed(2)}% ${lightness.toFixed(2)}%)`;
  const companion = sample.secondary ?? sample;
  const sceneLight = `hsl(${companion.hue.toFixed(2)} ${Math.min(56, companion.saturation * 76 * wash).toFixed(2)}% 39%)`;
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
  const peak = 54 - 14 * glare;
  let ambientGlow = peak;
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
      ? Math.min(48, Math.max(0, ambientCompanion.saturation) * 70 * wash)
      : Math.min(20, s * 0.25),
    ambientCompanion ? peak : ambientGlow - 3,
  );
  const tertiaryAmbient = readableAmbient(
    h,
    Math.min(65, s * 0.9),
    ambientGlow - 7,
  );
  // The portrait sits below the photograph. Limit the light on either side
  // independently of the moving backdrop and the more saturated metal frame.
  const other = sample.ambientSecondary ?? sample;
  const [left, right] = sample.ambientOnRight
    ? [sample, other]
    : [other, sample];
  const portraitLight = (
    source: Pick<BannerColour, 'hue' | 'saturation'>,
    lightness: number,
  ) => {
    const saturation =
      Math.min(68, unit(source.saturation) * 112) * (1 - 0.7 * glare);
    // Intense yellow against dark glass reads as olive. Warm only that
    // reflection towards gold, smoothly tapering off for adjacent hues.
    const yellow = unit(1 - Math.abs(source.hue - 60) / 30);
    const hue = source.hue - 14 * glare * yellow;
    return `hsl(${hue.toFixed(2)} ${saturation.toFixed(2)}% ${(lightness - 18 * glare).toFixed(2)}%)`;
  };
  return {
    '--q-personal-portrait-left': portraitLight(left, 54),
    '--q-personal-portrait-right': portraitLight(right, 61),
    '--q-personal-ornament-colour': hsl(
      Math.min(90, metalS * 0.95),
      Math.max(46, l),
    ),
    '--q-personal-ornament-shade': hsl(Math.min(75, metalS * 0.8), 27),
    '--q-personal-scene-color': hsl(Math.min(52, s * 0.72), 26),
    '--q-personal-scene-light': sceneLight,
    '--q-personal-scene-deep': hsl(Math.min(50, s * 0.68), 15),
    '--q-personal-card-ink': hsl(Math.min(35, s * 0.5), 17),
    // Keep the small slider grip luminous even when the room needs a dark tint.
    '--q-personal-card-pearl': hsl(Math.min(100, s * 1.65), 92),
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

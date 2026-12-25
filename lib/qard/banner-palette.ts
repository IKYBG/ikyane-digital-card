export type BannerPalette = { base: string; light: string; glow: string };

export const DEFAULT_BANNER_PALETTE: BannerPalette = {
  base: '#ded4c9',
  light: '#eee8e0',
  glow: '#f7f3ed',
};

/** Quantize a tiny thumbnail rather than averaging unrelated banner colors. */
export function paletteFromPixels(pixels: Uint8ClampedArray): BannerPalette {
  const buckets = new Map<string, { rgb: number[]; weight: number }>();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    const rgb = [pixels[i], pixels[i + 1], pixels[i + 2]];
    const max = Math.max(...rgb);
    const min = Math.min(...rgb);
    // Keep colored shadows (e.g. burgundy), but ignore near-black/white frames.
    if (max < 20 || min > 242) continue;
    const weight = 1 + (max - min) / 128;
    const key = rgb.map((v) => Math.floor(v / 32)).join(',');
    const bucket = buckets.get(key) ?? { rgb: [0, 0, 0], weight: 0 };
    rgb.forEach((v, channel) => {
      bucket.rgb[channel] += v * weight;
    });
    bucket.weight += weight;
    buckets.set(key, bucket);
  }
  const dominant = [...buckets.values()].sort((a, b) => b.weight - a.weight)[0];
  if (!dominant) return DEFAULT_BANNER_PALETTE;
  const rgb = dominant.rgb.map((v) => v / dominant.weight);
  const tint = (amount: number) =>
    `#${rgb
      .map((v) =>
        Math.round(v + (255 - v) * amount)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')}`;
  return { base: tint(0.08), light: tint(0.3), glow: tint(0.52) };
}

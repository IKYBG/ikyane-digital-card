/** Keep the banner's colour family, with restrained saturation and readable depth. */
export function bannerHue(pixels: ArrayLike<number>): number | null {
  const buckets = Array.from({ length: 24 }, () => 0);
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3] < 180) continue;
    const r = pixels[i] / 255,
      g = pixels[i + 1] / 255,
      b = pixels[i + 2] / 255;
    const max = Math.max(r, g, b),
      min = Math.min(r, g, b),
      delta = max - min;
    const light = (max + min) / 2;
    if (delta < 0.1 || light < 0.12 || light > 0.9) continue;
    let hue =
      max === r
        ? (g - b) / delta
        : max === g
          ? (b - r) / delta + 2
          : (r - g) / delta + 4;
    hue = (hue * 60 + 360) % 360;
    buckets[Math.round(hue / 15) % 24] += delta * (1 - Math.abs(light - 0.5));
  }
  const strongest = Math.max(...buckets);
  return strongest > 0 ? buckets.indexOf(strongest) * 15 : null;
}

export function bannerTokens(hue: number): Record<string, string> {
  const h = ((hue % 360) + 360) % 360;
  return {
    '--q-personal-backdrop': `hsl(${h} 48% 20%)`,
    '--q-personal-accent': `hsl(${h} 42% 24%)`,
    '--q-personal-accent-soft': `hsl(${h} 26% 94%)`,
    '--q-personal-accent-border': `hsl(${h} 28% 67%)`,
  };
}

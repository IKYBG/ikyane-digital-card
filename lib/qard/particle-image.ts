/** Geometry shared by the photograph and its colour-sampled particle field. */
export function particleImageFit(
  width: number,
  height: number,
  imageWidth: number,
  imageHeight: number,
  fit: 'cover' | 'contain' = 'cover',
): [number, number] {
  if (Math.min(width, height, imageWidth, imageHeight) <= 0) return [1, 1];
  const scale = (fit === 'contain' ? Math.min : Math.max)(
    width / imageWidth,
    height / imageHeight,
  );
  return [width / (imageWidth * scale), height / (imageHeight * scale)];
}

/** Stratified source samples keep small silhouettes legible. The permutation
 * distributes every processed prefix over the image when density is reduced. */
export function createParticleSeeds(
  count: number,
  width: number,
  height: number,
) {
  const columns = Math.max(
    1,
    Math.ceil(Math.sqrt((count * width) / Math.max(1, height))),
  );
  const rows = Math.ceil(count / columns);
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  let stride = Math.max(1, Math.floor(count * 0.61803398875));
  while (gcd(stride, count) !== 1) stride++;
  const seeds = new Float32Array(count * 4);
  const initial = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const cell = (i * stride) % count;
    const row = Math.floor(cell / columns);
    const rowWidth = Math.min(columns, count - row * columns);
    const offset = i * 4;
    seeds[offset] = initial[offset] =
      ((cell % columns) + 0.5 + (Math.random() - 0.5) * 0.14) / rowWidth;
    seeds[offset + 1] = initial[offset + 1] =
      (row + 0.5 + (Math.random() - 0.5) * 0.14) / rows;
    seeds[offset + 2] = Math.random();
    seeds[offset + 3] = Math.random();
  }
  return { seeds, initial };
}

export function particleImageQuality(
  width: number,
  height: number,
  coarse: boolean,
  cores: number,
) {
  const economical = cores > 0 && cores <= 4;
  const ceiling = economical ? 120_000 : coarse ? 220_000 : 500_000;
  return {
    count: Math.round(
      Math.max(24_000, Math.min(ceiling, width * height * 1.5)),
    ),
    dpr: economical || coarse ? 1.5 : 2,
    fps: economical || coarse ? 30 : 60,
  };
}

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

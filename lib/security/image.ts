import sharp from 'sharp';

export async function sanitizeImage(
  bytes: Uint8Array,
  bucket: 'avatars' | 'banners',
) {
  const metadata = await sharp(bytes, {
    limitInputPixels: 40_000_000,
  }).metadata();
  if (
    !metadata.format ||
    !['jpeg', 'png', 'webp', 'gif'].includes(metadata.format)
  )
    throw new Error('Unsupported image');
  const pages = metadata.pages ?? 1;
  const frameHeight = metadata.pageHeight ?? metadata.height ?? 0;
  const pixels = (metadata.width ?? 0) * frameHeight * pages;
  if (
    pages > 120 ||
    pixels > 40_000_000 ||
    (metadata.delay ?? []).reduce((a, b) => a + b, 0) > 20_000
  )
    throw new Error('Animation exceeds limits');
  return sharp(bytes, { animated: true, limitInputPixels: 40_000_000 })
    .rotate()
    .resize({
      width: bucket === 'avatars' ? 1200 : 1560,
      height: bucket === 'avatars' ? 1200 : 1560,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp({ quality: 85, effort: 3 })
    .toBuffer();
}

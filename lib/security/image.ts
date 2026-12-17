import sharp from 'sharp';

export async function sanitizeImage(bytes: Uint8Array, bucket: 'avatars' | 'banners') {
  const image = sharp(bytes, { limitInputPixels: 40_000_000, animated: false });
  const metadata = await image.metadata();
  if (!metadata.format || !['jpeg', 'png', 'webp'].includes(metadata.format))
    throw new Error('Unsupported image');
  return image.rotate().resize({
    width: bucket === 'avatars' ? 1200 : 1560,
    height: bucket === 'avatars' ? 1200 : 1560,
    fit: 'inside', withoutEnlargement: true,
  }).webp({ quality: 88 }).toBuffer();
}

import sharp from 'sharp';

export async function servicePhoto(bytes: Uint8Array) {
  const photo = sharp(bytes, { limitInputPixels: 40000000 });
  const metadata = await photo.metadata();
  if (
    !['jpeg', 'webp', 'png', 'gif'].includes(metadata.format) ||
    (metadata.pages ?? 1) !== 1
  )
    throw new Error('Image fixe requise');
  const render = (size: number, quality: number) =>
    photo
      .clone()
      .rotate()
      .resize(size, size, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality, effort: 3 })
      .toBuffer();
  const thumb = await render(210, 74);
  let image = await render(960, 83);
  if (image.length > 196608) image = await render(720, 72);
  if (image.length > 196608 || thumb.length > 49152)
    throw new Error('Image trop lourde');
  return { image: image.toString('base64'), thumb: thumb.toString('base64') };
}

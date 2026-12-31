import { expect, it } from 'vitest';
import sharp from 'sharp';
import { servicePhoto } from './service-image';

it('rejects invalid files and vector content', async () => {
  for (const data of [
    'bad',
    '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"></svg>',
  ])
    await expect(servicePhoto(Buffer.from(data))).rejects.toThrow();
});
it('generates two bounded renditions without original metadata', async () => {
  const source = await sharp({
    create: { width: 1250, height: 1800, channels: 3, background: '#071d37' },
  })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();
  const result = await servicePhoto(source);
  for (const [key, limit] of [
    ['image', 960],
    ['thumb', 210],
  ] as const) {
    const data = await sharp(Buffer.from(result[key], 'base64')).metadata();
    expect(data.format).toBe('webp');
    expect(data.exif).toBeUndefined();
    expect(data.width).toBe(limit);
    expect(data.height).toBeLessThan(limit);
  }
});

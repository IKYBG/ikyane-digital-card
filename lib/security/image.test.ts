import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import { sanitizeImage } from './image';
describe('uploaded images', () => {
  it('rejects disguised HTML and SVG even if declared image/jpeg', async () => {
    await expect(
      sanitizeImage(Buffer.from('<script>alert(1)</script>'), 'avatars'),
    ).rejects.toThrow();
    await expect(
      sanitizeImage(
        Buffer.from(
          '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>',
        ),
        'avatars',
      ),
    ).rejects.toThrow();
  });
  it('decodes and rewrites a real image to bounded WebP without metadata', async () => {
    const input = await sharp({
      create: { width: 1600, height: 100, channels: 3, background: 'red' },
    })
      .jpeg()
      .toBuffer();
    const output = await sanitizeImage(input, 'avatars');
    const metadata = await sharp(output).metadata();
    expect(metadata.format).toBe('webp');
    expect(metadata.width).toBe(1200);
    expect(metadata.exif).toBeUndefined();
  });
});

describe('animated profile media', () => {
  it('preserves both frames and timing when a GIF is rewritten to WebP', async () => {
    const pixels = Buffer.from([
      255, 0, 0, 255, 0, 0, 255, 0, 0, 255, 0, 0, 0, 0, 255, 0, 0, 255, 0, 0,
      255, 0, 0, 255,
    ]);
    const gif = await sharp(pixels, {
      raw: { width: 2, height: 4, channels: 3, pageHeight: 2 },
    })
      .gif({ delay: [120, 240], loop: 0 })
      .toBuffer();
    const output = await sanitizeImage(gif, 'banners');
    const metadata = await sharp(output, { animated: true }).metadata();
    expect(metadata.format).toBe('webp');
    expect(metadata.pages).toBe(2);
    expect(metadata.delay).toEqual([120, 240]);
  });
  it('rejects animations whose duration exceeds the upload budget', async () => {
    const gif = await sharp({
      create: {
        width: 2,
        height: 4,
        channels: 3,
        background: 'red',
        pageHeight: 2,
      },
    })
      .gif({ delay: [15000, 15000] })
      .toBuffer();
    await expect(sanitizeImage(gif, 'banners')).rejects.toThrow();
  });
});

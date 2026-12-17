import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import { sanitizeImage } from './image';
describe('uploaded images', () => {
  it('rejects disguised HTML and SVG even if declared image/jpeg', async () => {
    await expect(sanitizeImage(Buffer.from('<script>alert(1)</script>'), 'avatars')).rejects.toThrow();
    await expect(sanitizeImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>'), 'avatars')).rejects.toThrow();
  });
  it('decodes and rewrites a real image to bounded WebP without metadata', async () => {
    const input = await sharp({ create: { width: 1600, height: 100, channels: 3, background: 'red' } }).jpeg().toBuffer();
    const output = await sanitizeImage(input, 'avatars');
    const metadata = await sharp(output).metadata();
    expect(metadata.format).toBe('webp');
    expect(metadata.width).toBe(1200);
    expect(metadata.exif).toBeUndefined();
  });
});

import { getImageProps } from 'next/image';
import { bannerColour, type BannerColour } from './banner-palette';

// Dashboard, live preview and public card share one decode per image URL.
const samples = new Map<string, Promise<BannerColour | null>>();
export function sampleBanner(banner: string): Promise<BannerColour | null> {
  const cached = samples.get(banner);
  if (cached) return cached;
  const result = new Promise<BannerColour | null>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.decoding = 'async';
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 32;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) throw new Error('Image sampling unavailable');
        context.drawImage(image, 0, 0, 32, 32);
        resolve(bannerColour(context.getImageData(0, 0, 32, 32).data));
      } catch (error) {
        reject(error);
      }
    };
    image.onerror = () => reject(new Error('Banner unavailable'));
    // A 32px sample must not download/decode the original multi-megapixel photo.
    image.src = getImageProps({
      src: banner,
      alt: '',
      width: 32,
      height: 32,
    }).props.src;
  });
  if (samples.size >= 20) samples.clear();
  samples.set(banner, result);
  void result.catch(() => samples.delete(banner));
  return result;
}

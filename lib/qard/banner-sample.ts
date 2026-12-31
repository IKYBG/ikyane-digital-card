import { getImageProps } from 'next/image';
import {
  bannerColour,
  bannerReflection,
  type BannerColour,
} from './banner-palette';

// Dashboard, live preview and public card share one decode per image URL.
const colours = new Map<string, BannerColour | null>();
export const cachedBannerColour = (banner: string) => colours.get(banner);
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
        const colour = readBannerColour(image);
        rememberBannerColour(banner, colour);
        resolve(colour);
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

// A freshly cropped image is already decoded. Sample it before encoding so
// the dashboard need not fetch the same upload back through the image CDN.
export function readBannerColour(source: CanvasImageSource) {
  const canvas = document.createElement('canvas');
  const size = 32;
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Image sampling unavailable');
  context.drawImage(source, 0, 0, size, size);
  const pixels = context.getImageData(0, 0, size, size).data;
  const colour = bannerColour(pixels);
  if (colour) colour.reflection = bannerReflection(pixels, size);
  return colour;
}

export function rememberBannerColour(
  banner: string,
  colour: BannerColour | null,
) {
  if (colours.size >= 20) colours.clear();
  colours.set(banner, colour);
  if (samples.size >= 20) samples.clear();
  samples.set(banner, Promise.resolve(colour));
}

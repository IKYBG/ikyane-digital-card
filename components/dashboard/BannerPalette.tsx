'use client';

import { useEffect } from 'react';
import { bannerHue, bannerTokens } from '@/lib/qard/banner-palette';

const cache = new Map<string, number | null>();
const keys = Object.keys(bannerTokens(0));

/** One small sample per banner; scoped to the dashboard's lifetime, including portals. */
export function BannerPalette({ banner }: { banner: string | null }) {
  useEffect(() => {
    const root = document.documentElement;
    const previous = keys.map((key) => root.style.getPropertyValue(key));
    return () => {
      keys.forEach((key, index) =>
        previous[index]
          ? root.style.setProperty(key, previous[index])
          : root.style.removeProperty(key),
      );
      delete root.dataset.qardPalette;
    };
  }, []);
  useEffect(() => {
    let cancelled = false;
    const root = document.documentElement;
    const apply = (hue: number | null) => {
      if (cancelled) return;
      if (hue === null) {
        keys.forEach((key) => root.style.removeProperty(key));
        delete root.dataset.qardPalette;
        return;
      }
      Object.entries(bannerTokens(hue)).forEach(([key, value]) =>
        root.style.setProperty(key, value),
      );
      root.dataset.qardPalette = 'true';
    };
    if (!banner) {
      apply(null);
      return;
    }
    if (cache.has(banner)) {
      apply(cache.get(banner)!);
      return;
    }
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.decoding = 'async';
    image.onload = () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 32;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) {
          apply(null);
          return;
        }
        context.drawImage(image, 0, 0, 32, 32);
        const hue = bannerHue(context.getImageData(0, 0, 32, 32).data);
        if (cache.size >= 20) cache.clear();
        cache.set(banner, hue);
        apply(hue);
      } catch {
        apply(null);
      }
    };
    image.onerror = () => apply(null);
    image.src = banner;
    return () => {
      cancelled = true;
      image.onload = image.onerror = null;
    };
  }, [banner]);
  return null;
}

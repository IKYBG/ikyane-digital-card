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
    let resetTimer: ReturnType<typeof setTimeout> | undefined;
    const root = document.documentElement;
    const apply = (hue: number | null) => {
      if (cancelled) return;
      if (hue === null) {
        keys.forEach((key) => root.style.removeProperty(key));
        resetTimer = setTimeout(() => {
          delete root.dataset.qardPalette;
        }, 700);
        return;
      }
      const tokens = bannerTokens(hue);
      const current =
        parseFloat(
          getComputedStyle(root).getPropertyValue('--q-palette-rotation'),
        ) || 0;
      const target = parseFloat(tokens['--q-palette-rotation']);
      // Follow the short arc; never sweep through a full rainbow.
      tokens['--q-palette-rotation'] =
        `${current + ((((target - current) % 360) + 540) % 360) - 180}deg`;
      Object.entries(tokens).forEach(([key, value]) =>
        root.style.setProperty(key, value),
      );
      root.dataset.qardPalette = 'true';
    };
    const cleanup = () => {
      cancelled = true;
      clearTimeout(resetTimer);
    };
    if (!banner) {
      apply(null);
      return cleanup;
    }
    if (cache.has(banner)) {
      apply(cache.get(banner)!);
      return cleanup;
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
        if (!context) return;
        context.drawImage(image, 0, 0, 32, 32);
        const hue = bannerHue(context.getImageData(0, 0, 32, 32).data);
        if (cache.size >= 20) cache.clear();
        cache.set(banner, hue);
        apply(hue);
      } catch {
        // Keep the current palette if sampling fails; never flash back to brown.
      }
    };
    image.onerror = () => {};
    image.src = banner;
    return () => {
      cleanup();
      image.onload = image.onerror = null;
    };
  }, [banner]);
  return null;
}

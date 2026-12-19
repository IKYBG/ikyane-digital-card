'use client';

import { useEffect, useRef } from 'react';
import { bannerHue, bannerTokens } from '@/lib/qard/banner-palette';

const cache = new Map<string, number | null>();
const keys = Object.keys(bannerTokens(0));

/** One small sample per banner; scoped to the dashboard's lifetime, including portals. */
export function BannerPalette({ banner }: { banner: string | null }) {
  const arriving = useRef(true);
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
      delete root.dataset.qardPalettePhase;
    };
  }, []);
  useEffect(() => {
    let cancelled = false;
    let resetTimer: ReturnType<typeof setTimeout> | undefined;
    let arrivalTimer: ReturnType<typeof setTimeout> | undefined;
    let paintFrame = 0;
    const root = document.documentElement;
    const apply = (hue: number | null) => {
      if (cancelled) return;
      if (hue === null) {
        arriving.current = false;
        keys.forEach((key) => root.style.removeProperty(key));
        resetTimer = setTimeout(() => {
          delete root.dataset.qardPalette;
        }, 1150);
        return;
      }
      const paint = () => {
        if (cancelled) return;
        Object.entries(bannerTokens(hue)).forEach(([key, value]) =>
          root.style.setProperty(key, value),
        );
        root.dataset.qardPalette = 'true';
      };
      if (arriving.current) {
        root.dataset.qardPalettePhase = 'arrival';
        // Paint the neutral shell before applying even a cached banner palette.
        paintFrame = requestAnimationFrame(() => {
          paintFrame = requestAnimationFrame(() => {
            arriving.current = false;
            paint();
            arrivalTimer = setTimeout(() => {
              delete root.dataset.qardPalettePhase;
            }, 2700);
          });
        });
      } else {
        paint();
      }
    };
    const cleanup = () => {
      cancelled = true;
      clearTimeout(resetTimer);
      clearTimeout(arrivalTimer);
      cancelAnimationFrame(paintFrame);
      delete root.dataset.qardPalettePhase;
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

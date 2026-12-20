'use client';

import { useEffect, useRef } from 'react';
import { bannerTokens, type BannerColour } from '@/lib/qard/banner-palette';

import { sampleBanner } from '@/lib/qard/banner-sample';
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
    const apply = (colour: BannerColour | null) => {
      if (cancelled) return;
      if (colour === null) {
        arriving.current = false;
        keys.forEach((key) => root.style.removeProperty(key));
        resetTimer = setTimeout(() => {
          delete root.dataset.qardPalette;
        }, 1150);
        return;
      }
      const paint = () => {
        if (cancelled) return;
        Object.entries(bannerTokens(colour)).forEach(([key, value]) =>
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
    void sampleBanner(banner)
      .then(apply)
      .catch(() => {
        // A failed sample retains the current palette.
      });
    return cleanup;
  }, [banner]);
  return null;
}

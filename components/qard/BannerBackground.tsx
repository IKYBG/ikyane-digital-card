'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import {
  DEFAULT_BANNER_PALETTE,
  paletteFromPixels,
  type BannerPalette,
} from '@/lib/qard/banner-palette';
import styles from './BannerBackground.module.css';

export const BANNER_BACKGROUND_EVENT = 'qard:banner-background';
const paletteCache = new Map<string, BannerPalette>();

export function BannerBackground({
  bannerUrl,
  live = false,
}: {
  bannerUrl: string | null;
  live?: boolean;
}) {
  const [override, setOverride] = useState<{
    original: string | null;
    url: string | null;
  } | null>(null);
  const source = override?.original === bannerUrl ? override.url : bannerUrl;
  const [sampled, setSampled] = useState(DEFAULT_BANNER_PALETTE);
  const palette = source
    ? (paletteCache.get(source) ?? sampled)
    : DEFAULT_BANNER_PALETTE;

  useEffect(() => {
    if (!live) return;
    const update = (event: Event) =>
      setOverride({
        original: bannerUrl,
        url: (event as CustomEvent<string | null>).detail,
      });
    window.addEventListener(BANNER_BACKGROUND_EVENT, update);
    return () => window.removeEventListener(BANNER_BACKGROUND_EVENT, update);
  }, [live, bannerUrl]);

  useEffect(() => {
    if (!source || paletteCache.has(source)) return;
    let active = true;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.decoding = 'async';
    image.onload = () => {
      if (!active) return;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 32;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) return;
        context.drawImage(image, 0, 0, 32, 32);
        const next = paletteFromPixels(context.getImageData(0, 0, 32, 32).data);
        if (paletteCache.size >= 12)
          paletteCache.delete(paletteCache.keys().next().value!);
        paletteCache.set(source, next);
        setSampled(next);
      } catch {
        // A third-party image may disallow pixel access; keep a quiet neutral background.
        setSampled(DEFAULT_BANNER_PALETTE);
      }
    };
    image.onerror = () => {
      if (active) setSampled(DEFAULT_BANNER_PALETTE);
    };
    image.src = source;
    return () => {
      active = false;
      image.onload = image.onerror = null;
    };
  }, [source]);

  return (
    <div
      className={styles.background}
      aria-hidden="true"
      style={
        {
          '--banner-base': palette.base,
          '--banner-light': palette.light,
          '--banner-glow': palette.glow,
        } as CSSProperties
      }
    >
      <i className={styles.base} />
      <i className={styles.light} />
      <i className={styles.glow} />
      <i className={styles.drift} />
    </div>
  );
}

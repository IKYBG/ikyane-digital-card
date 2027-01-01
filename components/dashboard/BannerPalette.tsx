'use client';

import { useLayoutEffect, useRef } from 'react';
import { bannerTokens, type BannerColour } from '@/lib/qard/banner-palette';
import { cachedBannerColour, sampleBanner } from '@/lib/qard/banner-sample';

const keys = Object.keys(bannerTokens(0));
const changeEvent = 'qard:banner-saved';

export function bannerSaved(url: string | null) {
  window.dispatchEvent(new CustomEvent(changeEvent, { detail: url }));
}

// Preserve the previous gradients at their current position. Only this inert
// layer fades. Interpolating inherited CSS variables would repaint every
// descendant of <html> on every frame, including the editor and dock.
function fadeBackdrop() {
  if (matchMedia('(prefers-reduced-motion: reduce), (update: slow)').matches)
    return;
  const layers: HTMLElement[] = [];
  for (const source of document.querySelectorAll<HTMLElement>(
    ':is(.dashboard-shell, .mobile-dashboard-nav) [data-ambient-light]',
  )) {
    if (!source.getClientRects().length || !source.animate) continue;
    const layer = source.cloneNode(true) as HTMLElement;
    layer.removeAttribute('data-ambient-light');
    layer.dataset.paletteFade = '';
    layer.style.backgroundColor = getComputedStyle(source).backgroundColor;
    Array.from(source.children).forEach((child, i) => {
      const current = getComputedStyle(child);
      const copy = layer.children[i] as HTMLElement;
      copy.style.backgroundImage = current.backgroundImage;
      copy.style.transform = current.transform;
      copy.style.animation = 'none';
    });
    source.after(layer);
    layers.push(layer);
    const fade = layer.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 540,
      easing: 'cubic-bezier(.27,.1,.2,1)',
      fill: 'forwards',
    });
    const remove = () => layer.remove();
    void fade.finished.then(remove, remove);
  }
  return () => layers.forEach((layer) => layer.remove());
}

/** The layout owns the palette across pages, including portals. */
export function BannerPalette({ banner }: { banner: string | null }) {
  const update = useRef<(url: string | null) => void>(() => {});
  useLayoutEffect(() => {
    const root = document.documentElement;
    const previous = keys.map((key) => root.style.getPropertyValue(key));
    let current: string | null | undefined;
    let firstPaint = true;
    let revision = 0;
    let release: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout>;
    update.current = (url) => {
      if (current === url) return;
      const first = firstPaint;
      firstPaint = false;
      current = url;
      const request = ++revision;
      const apply = (colour: BannerColour | null) => {
        if (request !== revision) return;
        clearTimeout(timer);
        release?.();
        if (first) root.dataset.qardPalettePhase = 'arrival';
        else {
          delete root.dataset.qardPalettePhase;
          release = fadeBackdrop();
        }
        if (colour === null) {
          keys.forEach((key) => root.style.removeProperty(key));
          delete root.dataset.qardPalette;
        } else {
          Object.entries(bannerTokens(colour)).forEach(([key, value]) =>
            root.style.setProperty(key, value),
          );
          root.dataset.qardPalette = 'true';
        }
        if (first)
          timer = setTimeout(() => {
            delete root.dataset.qardPalettePhase;
          }, 350);
      };
      // Pricing and the workspace remount this owner. Apply a known
      // banner in the same commit, before any neutral frame can paint.
      const warm = url ? cachedBannerColour(url) : null;
      if (warm !== undefined) apply(warm);
      else if (url)
        void sampleBanner(url).then(apply, () => {
          // Don't borrow the previous photo's colours if this one failed.
          if (request !== revision) return;
          apply(null);
          current = undefined;
        });
    };
    const saved = (event: Event) =>
      update.current((event as CustomEvent<string | null>).detail);
    window.addEventListener(changeEvent, saved);
    return () => {
      ++revision;
      clearTimeout(timer);
      release?.();
      window.removeEventListener(changeEvent, saved);
      keys.forEach((key, index) =>
        previous[index]
          ? root.style.setProperty(key, previous[index])
          : root.style.removeProperty(key),
      );
      delete root.dataset.qardPalette;
      delete root.dataset.qardPalettePhase;
    };
  }, []);
  useLayoutEffect(() => {
    update.current(banner);
  }, [banner]);
  return null;
}

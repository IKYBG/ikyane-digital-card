'use client';
import { useLayoutEffect, type RefObject } from 'react';
import { preparePreviewSurface } from '@/lib/qard/preview-surface';

/** Bake the existing metal lighting once, outside the route/choice transition.
 * Reserve geometry without painting the filtered vector during the slide.
 */
export function usePreviewTexture(
  ref: RefObject<HTMLElement | null>,
  revision: unknown,
) {
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    let task: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let size = '';
    let visible = true;
    let dirty = true;
    const prepare = () => {
      clearTimeout(timer);
      dirty = true;
      if (!visible) return;
      task?.abort();
      delete root.dataset.vectorFallback;
      timer = setTimeout(() => {
        dirty = false;
        task = new AbortController();
        const { signal } = task;
        void preparePreviewSurface(root, signal).then(() => {
          if (
            !signal.aborted &&
            root.querySelector('svg[data-ornament]') &&
            !root.querySelector('canvas[data-ornament-texture]')
          )
            root.dataset.vectorFallback = 'true';
        });
      }, 16);
    };
    const visibility = new IntersectionObserver(([entry]) => {
      root.dataset.previewOffscreen = String(!entry.isIntersecting);
      if (visible === entry.isIntersecting) return;
      visible = entry.isIntersecting;
      if (dirty) prepare();
    });
    visibility.observe(root);
    const resize = new ResizeObserver(([entry]) => {
      const next = `${Math.round(entry.contentRect.width)}:${Math.round(entry.contentRect.height)}`;
      if (!size) {
        size = next;
        return;
      }
      if (next === size) return;
      size = next;
      prepare();
    });
    // Trace chunks can arrive after the card. Ignore our own canvas insertion
    // and style writes, otherwise preparing the surface would prepare it again.
    // An editor or a friend's card can own a palette independently of
    // the dashboard. Observe only the owner of this ornament.
    const owner =
      root.closest<HTMLElement>('[data-palette-ready]') ??
      document.documentElement;
    const rootStyle = owner.style;
    const tokens = () =>
      [
        rootStyle?.getPropertyValue('--q-personal-ornament-colour'),
        rootStyle?.getPropertyValue('--q-personal-ornament-shade'),
      ].join('|');
    let palette = tokens();
    const traces = new MutationObserver((records) => {
      // Native safe-area and keyboard updates also write to :root.
      // Keep the prepared canvas attached when its colours have not changed.
      // Keep the last frame while a replacement photograph is decoding.
      const current =
        owner.dataset.paletteReady === 'false' ? palette : tokens();
      const changed = current !== palette;
      palette = current;
      if (
        changed ||
        records.some(
          (record) =>
            record.target instanceof SVGElement ||
            [...record.addedNodes].some(
              (node) =>
                node instanceof Element &&
                (node.matches('svg[data-ornament]') ||
                  node.querySelector('svg[data-ornament]')),
            ),
        )
      )
        prepare();
    });
    resize.observe(root);
    traces.observe(root, { childList: true, subtree: true });
    traces.observe(owner, {
      attributes: true,
      attributeFilter: ['style', 'data-palette-ready'],
    });
    // The texture cache attaches a matching canvas synchronously, before
    // the returning card paints. Cold rasterisation stays off this path.
    if (root.querySelector('svg[data-ornament]')) {
      task = new AbortController();
      void preparePreviewSurface(root, task.signal, { cacheOnly: true });
    }
    if (root.querySelector('canvas[data-ornament-texture]')) dirty = false;
    else prepare();
    return () => {
      clearTimeout(timer);
      resize.disconnect();
      traces.disconnect();
      visibility.disconnect();
      delete root.dataset.previewOffscreen;
      task?.abort();
    };
  }, [ref, revision]);
}

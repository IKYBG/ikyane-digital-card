'use client';
import { useEffect, type RefObject } from 'react';
import { preparePreviewSurface } from '@/lib/qard/preview-surface';

/** Bake the existing metal lighting once, outside the route/choice transition.
 * Keep the vector visible until decoding succeeds; cancel stale colours/sizes.
 */
export function usePreviewTexture(
  ref: RefObject<HTMLElement | null>,
  revision: unknown,
) {
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    let task: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let size = '';
    let visible = true;
    const prepare = () => {
      clearTimeout(timer);
      task?.abort();
      if (!visible) return;
      timer = setTimeout(() => {
        task = new AbortController();
        void preparePreviewSurface(root, task.signal);
      }, 450);
    };
    const visibility = new IntersectionObserver(([entry]) => {
      root.dataset.previewOffscreen = String(!entry.isIntersecting);
      if (visible === entry.isIntersecting) return;
      visible = entry.isIntersecting;
      prepare();
    });
    visibility.observe(root);
    const resize = new ResizeObserver(([entry]) => {
      const next = `${Math.round(entry.contentRect.width)}:${Math.round(entry.contentRect.height)}`;
      if (next === size) return;
      size = next;
      prepare();
    });
    // Trace chunks can arrive after the card. Ignore our own canvas insertion
    // and style writes, otherwise preparing the surface would prepare it again.
    const rootStyle = document.documentElement.style;
    const tokens = () =>
      [
        rootStyle?.getPropertyValue('--q-personal-ornament-colour'),
        rootStyle?.getPropertyValue('--q-personal-ornament-shade'),
      ].join('|');
    let palette = tokens();
    const traces = new MutationObserver((records) => {
      // Native safe-area and keyboard updates also write to :root.
      // Keep the prepared canvas attached when its colours have not changed.
      const current = tokens();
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
    // Banner sampling writes inherited colour tokens to the document root.
    // A slow image must not leave the first neutral palette baked into metal.
    traces.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['style'],
    });
    prepare();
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

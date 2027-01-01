import { reliefPalette, renderRelief } from './ornament-relief';

/** Budget the *decoded* texture, not just its compressed download size. */
export function ornamentTextureSize(
  width: number,
  height: number,
  dpr: number,
) {
  const scale = Math.min(
    Math.max(2, dpr),
    3,
    Math.sqrt(3_000_000 / (width * height)),
  );
  return {
    width: Math.max(1, Math.floor(width * scale)),
    height: Math.max(1, Math.floor(height * scale)),
  };
}

const paintProperties = [
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'fill-rule',
  'clip-rule',
  'opacity',
  'stop-color',
  'stop-opacity',
  'lighting-color',
  'color-interpolation-filters',
  'mask-type',
];

/** Resolve inherited theme colours before the SVG leaves its CSS document. */
export function serializeOrnament(
  svg: SVGSVGElement,
  width: number,
  height: number,
) {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const sources = [svg, ...svg.querySelectorAll<SVGElement>('*')];
  const copies = [clone, ...clone.querySelectorAll<SVGElement>('*')];
  sources.forEach((source, i) => {
    const css = getComputedStyle(source);
    copies[i].removeAttribute('class');
    copies[i].removeAttribute('style');
    for (const property of paintProperties) {
      // Do not materialize inherited defaults on a <defs> path: doing so
      // would override the <use> material inside its SVG instance tree.
      if (
        !source.hasAttribute(property) &&
        !source.style.getPropertyValue(property)
      )
        continue;
      const value = css.getPropertyValue(property);
      if (value)
        copies[i].style.setProperty(
          property,
          value.replace(/url\(["']?[^)#]*#([^)'"\s]+)["']?\)/g, 'url(#$1)'),
        );
    }
  });
  // Ten percent overscan includes the tips and contact shadow outside the card.
  clone.removeAttribute('data-motion');
  clone.setAttribute('viewBox', '-36 -52 432 624');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  let markup = new XMLSerializer().serializeToString(clone);
  // React instance IDs change on reopen; geometry, palette and size do not.
  [...clone.querySelectorAll('[id]')].forEach((node, index) => {
    const id = node.id;
    markup = markup
      .replaceAll(`#${id}`, `#ornament-${index}`)
      .replaceAll(`id="${id}"`, `id="ornament-${index}"`);
  });
  return markup;
}

// Only track the identity of pixels already held by navigation. The
// snapshot owns its lifetime and no extra decoded image is kept here.
const lightingKeys = new WeakMap<HTMLCanvasElement, string>();
export function copyOrnament(
  source: HTMLCanvasElement,
  target: HTMLCanvasElement,
) {
  const ctx = target.getContext('2d');
  if (!ctx || !source.width || !source.height) return;
  ctx.drawImage(source, 0, 0);
  const key = lightingKeys.get(source);
  if (key) lightingKeys.set(target, key);
}

// The Style preview releases its own differently sized texture between
// getSnapshotBeforeUpdate and the home card's layout effect. Keep a reference
// to the home frame just for that commit, independent of the one-entry cache.
let returningHome: HTMLCanvasElement | undefined;
export function recoverHomeOrnament(frame: HTMLElement) {
  const canvas = frame.querySelector<HTMLCanvasElement>(
    '.card-home canvas[data-ornament-texture]',
  );
  if (!canvas || !lightingKeys.has(canvas)) return;
  returningHome = canvas;
  queueMicrotask(() => {
    if (returningHome === canvas) returningHome = undefined;
  });
}

// A single detached surface, at most 3 MP, expires after one minute. Taking it
// transfers ownership to the dialog; active and cached canvases never overlap.
let cached:
  | { key: string; canvas: HTMLCanvasElement; primed: boolean }
  | undefined;
let expiry: ReturnType<typeof setTimeout> | undefined;
function releaseCache() {
  clearTimeout(expiry);
  if (cached) cached.canvas.width = cached.canvas.height = 0;
  cached = undefined;
}
function retain(key: string, canvas: HTMLCanvasElement, primed = false) {
  // The outgoing home card already has a copy in its navigation layer.
  // Don't evict the destination texture during the very same commit.
  if (!primed && cached?.primed && cached.key !== key) return;
  releaseCache();
  cached = { key, canvas, primed };
  expiry = setTimeout(releaseCache, 60_000);
}
function take(key: string) {
  if (cached?.key !== key) {
    const home = returningHome;
    if (!home || lightingKeys.get(home) !== key) return;
    returningHome = undefined;
    // Keep the parked image intact during the final frames of a swipe.
    if (home.isConnected) {
      const copy = home.cloneNode(false) as HTMLCanvasElement;
      copyOrnament(home, copy);
      return copy;
    }
    return home;
  }
  const canvas = cached.canvas;
  clearTimeout(expiry);
  cached = undefined;
  return canvas;
}

/** A late palette must never be frozen into a neutral texture. */
async function waitForPalette(svg: SVGSVGElement, signal: AbortSignal) {
  const scene = svg.closest('[data-palette-ready="false"]');
  if (!scene) return;
  await new Promise<void>((resolve) => {
    const finish = () => {
      observer.disconnect();
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    };
    const observer = new MutationObserver(() => {
      if (scene.getAttribute('data-palette-ready') !== 'false') finish();
    });
    const timer = setTimeout(finish, 2000);
    observer.observe(scene, {
      attributes: true,
      attributeFilter: ['data-palette-ready'],
    });
    signal.addEventListener('abort', finish, { once: true });
  });
}

function textureSpec(svg: SVGSVGElement, onlyRelief = false) {
  const width = svg.clientWidth * 1.2,
    height = svg.clientHeight * 1.2;
  if (!width || !height) return;
  const size = ornamentTextureSize(width, height, window.devicePixelRatio || 1);
  const palette = reliefPalette(svg);
  if (!palette && onlyRelief) return;
  const key = palette
    ? JSON.stringify([
        svg.dataset.ornament,
        size.width,
        size.height,
        ...palette,
      ])
    : serializeOrnament(svg, size.width, size.height);

  return { key, palette, size };
}

// Speculative painting is worker-only. Reuse the single expiring slot and
// never evict a live card's texture or attach the probe to a dialog.
let priming: { key: string; task: Promise<void> } | undefined;
export async function primePreviewSurface(
  svg: SVGSVGElement,
  signal: AbortSignal,
) {
  if (signal.aborted || priming || !svg.isConnected) return;
  const spec = textureSpec(svg, true);
  if (!spec?.palette || cached?.key === spec.key) return;
  const { size, palette, key } = spec;
  const previous = cached;
  const task = renderRelief(svg, palette, size.width, size.height, signal, true)
    .then((canvas) => {
      if (canvas && !signal.aborted && cached === previous)
        retain(key, canvas, true);
    })
    .catch(() => {});
  priming = { key, task };
  try {
    await task;
  } finally {
    if (priming?.task === task) priming = undefined;
  }
}

/** Reuse lighting immediately, or prepare it once after the entrance settles. */
export async function preparePreviewSurface(
  root: HTMLElement,
  signal: AbortSignal,
  { cacheOnly = false }: { cacheOnly?: boolean } = {},
) {
  // A first opening has nothing to reuse. Avoid cloning paths and resolving
  // every SVG paint style on the click/entrance critical path.
  if (signal.aborted || (cacheOnly && !cached && !returningHome))
    return () => {};
  const restores: (() => void)[] = [];
  const restore = () => restores.splice(0).forEach((fn) => fn());
  signal.addEventListener('abort', restore, { once: true });
  await Promise.allSettled(
    [...root.querySelectorAll<SVGSVGElement>('svg[data-ornament]')].map(
      async (svg) => {
        if (
          signal.aborted ||
          root.dataset?.closing ||
          svg.style.display === 'none'
        )
          return;
        if (!cacheOnly && svg.closest('[data-palette-ready="false"]'))
          await waitForPalette(svg, signal);
        if (signal.aborted || svg.closest('[data-palette-ready="false"]'))
          return;
        // A desktop scene may still be interpolating the freshly sampled
        // colours. Never cache an intermediate tint. Touch scenes have no
        // colour transitions and a warm reveal stays synchronous.
        if (!cacheOnly) {
          const scene = svg.closest('[data-palette-ready]');
          const tint = scene
            ?.getAnimations()
            .filter(
              (animation) =>
                'transitionProperty' in animation &&
                String(animation.transitionProperty).startsWith(
                  '--q-personal-ornament-',
                ),
            );
          if (tint?.length) {
            await Promise.allSettled(
              tint.map((animation) => animation.finished),
            );
            if (signal.aborted || root.dataset?.closing || !svg.isConnected)
              return;
          }
        }
        const spec = textureSpec(svg);
        if (!spec) return;
        const { key, palette, size } = spec;
        const attach = (canvas: HTMLCanvasElement) => {
          lightingKeys.set(canvas, key);
          canvas.className = svg.getAttribute('class') || '';
          canvas.style.cssText = svg.style.cssText;
          Object.assign(canvas.style, {
            inset: '-10%',
            width: '120%',
            height: '120%',
          });
          canvas.setAttribute('aria-hidden', 'true');
          canvas.dataset.ornament = svg.dataset.ornament;
          canvas.dataset.motion =
            svg.dataset.animationEnabled === 'true'
              ? 'living'
              : (svg.dataset.motion ?? 'still');
          canvas.dataset.ornamentTexture = cacheOnly ? 'restored' : 'ready';
          const display = svg.style.display;
          svg.after(canvas);
          svg.style.display = 'none';
          restores.push(() => {
            canvas.remove();
            svg.style.display = display;
            retain(key, canvas);
          });
        };
        // A tap may coincide with the last milliseconds of the worker job.
        // Never paint that texture twice or block a synchronous cache check.
        if (!cacheOnly && priming?.key === key) {
          await priming.task;
          if (signal.aborted || root.dataset?.closing || !svg.isConnected)
            return;
        }
        const reusable = take(key);
        if (reusable) {
          attach(reusable);
          return;
        }
        if (cacheOnly) return;
        // A different size or palette cannot reuse the detached texture.
        // Release it before allocating the new surface on small devices.
        releaseCache();
        if (palette) {
          const surface = await renderRelief(
            svg,
            palette,
            size.width,
            size.height,
            signal,
          ).catch(() => undefined);
          if (signal.aborted || root.dataset?.closing || !svg.isConnected)
            return;
          if (surface) {
            attach(surface);
            return;
          }
        }
        const markup = palette
          ? serializeOrnament(svg, size.width, size.height)
          : key;
        const url = URL.createObjectURL(
          new Blob([markup], { type: 'image/svg+xml' }),
        );
        const image = new Image();
        let timer: ReturnType<typeof setTimeout> | undefined;
        let cancel = () => {};
        try {
          // A broken/unsupported decoder must never prevent access to the card.
          await Promise.race([
            new Promise<void>((resolve, reject) => {
              image.onload = () => resolve();
              image.onerror = () => reject(new Error('Ornament decode failed'));
              image.src = url;
            }),
            new Promise<never>((_, reject) => {
              cancel = () =>
                reject(new Error('Ornament preparation cancelled'));
              timer = setTimeout(cancel, 800);
              signal.addEventListener('abort', cancel, { once: true });
            }),
          ]);
          if (signal.aborted || root.dataset?.closing || !svg.isConnected)
            return;
          const canvas = document.createElement('canvas');
          canvas.width = size.width;
          canvas.height = size.height;
          const context = canvas.getContext('2d');
          if (!context) return;
          context.drawImage(image, 0, 0);
          attach(canvas);
        } catch {
          // Keep the original sharp vector as the bounded failure path.
        } finally {
          clearTimeout(timer);
          signal.removeEventListener('abort', cancel);
          image.onload = image.onerror = null;
          image.src = '';
          URL.revokeObjectURL(url);
        }
      },
    ),
  );
  return restore;
}

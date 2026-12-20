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
  clone.setAttribute('viewBox', '-36 -52 432 624');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  return new XMLSerializer().serializeToString(clone);
}

/** One lighting pass before entrance; subsequent frames composite plain pixels.
 * The native SVG stays owned by React. Only our adjacent canvas is disposable.
 * No user-agent branching, global bitmap cache, or permanent GPU allocation.
 */
export async function preparePreviewSurface(
  root: HTMLElement,
  signal: AbortSignal,
) {
  const restores: (() => void)[] = [];
  const restore = () => restores.splice(0).forEach((fn) => fn());
  signal.addEventListener('abort', restore, { once: true });
  await Promise.allSettled(
    [...root.querySelectorAll<SVGSVGElement>('svg[data-ornament]')].map(
      async (svg) => {
        if (signal.aborted) return;
        // A slow/unavailable banner can still open: keep its live vector so a
        // later palette result cannot leave a permanently neutral bitmap.
        if (svg.closest('[data-palette-ready="false"]')) return;
        const width = svg.clientWidth * 1.2,
          height = svg.clientHeight * 1.2;
        if (!width || !height || signal.aborted) return;
        const size = ornamentTextureSize(
          width,
          height,
          window.devicePixelRatio || 1,
        );
        const url = URL.createObjectURL(
          new Blob([serializeOrnament(svg, size.width, size.height)], {
            type: 'image/svg+xml',
          }),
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
          if (signal.aborted || !svg.isConnected) return;
          const canvas = document.createElement('canvas');
          canvas.width = size.width;
          canvas.height = size.height;
          const context = canvas.getContext('2d');
          if (!context) return;
          context.drawImage(image, 0, 0);
          canvas.className = svg.getAttribute('class') || '';
          canvas.style.cssText = svg.style.cssText;
          Object.assign(canvas.style, {
            inset: '-10%',
            width: '120%',
            height: '120%',
          });
          canvas.setAttribute('aria-hidden', 'true');
          canvas.dataset.ornament = svg.dataset.ornament;
          canvas.dataset.motion = 'living';
          canvas.dataset.ornamentTexture = 'ready';
          const display = svg.style.display;
          svg.after(canvas);
          svg.style.display = 'none';
          restores.push(() => {
            canvas.remove();
            canvas.width = canvas.height = 0;
            svg.style.display = display;
          });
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

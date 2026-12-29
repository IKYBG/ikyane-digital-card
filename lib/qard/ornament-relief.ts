import { paintLocalRelief } from './tint-relief';
import { tintOffThread, warmThread } from './relief-thread';
import { ornamentId, type OrnamentId } from './ornaments';

// Only retain the selected map. Thumbnails keep their lightweight vector.
let last:
  | {
      motif: OrnamentId;
      request: Promise<Blob | null>;
      controller: AbortController;
    }
  | undefined;

export function warmRelief(motif: OrnamentId) {
  if (
    motif === 'none' ||
    typeof window === 'undefined' ||
    typeof createImageBitmap !== 'function'
  )
    return;
  if (last?.motif === motif) return last.request;
  last?.controller.abort();
  const controller = new AbortController();
  const request = fetch('/relief/v1/' + motif + '.webp', {
    signal: controller.signal,
    priority: 'low',
  })
    .then((response) => {
      if (!response.ok) throw new Error('Relief unavailable');
      return response.blob();
    })
    .then((blob) => {
      if (!controller.signal.aborted) warmThread(motif, blob);
      return blob;
    })
    .catch(() => {
      // Hover, focus and touch can all fire in a single failed opening.
      // Let the vector take over and allow a fresh attempt shortly after.
      if (!controller.signal.aborted)
        setTimeout(() => {
          if (last?.controller === controller) last = undefined;
        }, 2000);
      return null;
    });
  last = { motif, request, controller };
  return request;
}

// Resolve the actual theme, including CSS color-mix(), through the browser.
// The five stops also serve as a small, stable key across React instances.
export function reliefPalette(svg: SVGSVGElement) {
  if (svg.dataset.bannerDepth !== '180' || svg.dataset.thumbnail) return;
  const stops = svg.querySelectorAll(
    'linearGradient[spreadMethod="reflect"] stop',
  );
  const specular = svg.querySelector('feSpecularLighting');
  const shadow = svg.querySelector('use[opacity]');
  if (stops.length !== 7 || !specular || !shadow) return;
  return [
    ...[0, 2, 3].map((i) =>
      getComputedStyle(stops[i]).getPropertyValue('stop-color'),
    ),
    getComputedStyle(specular).getPropertyValue('lighting-color'),
    getComputedStyle(shadow).fill,
  ];
}

export async function renderRelief(
  svg: SVGSVGElement,
  palette: string[],
  width: number,
  height: number,
  signal: AbortSignal,
  workerOnly = false,
) {
  const motif = ornamentId(svg.dataset.ornament);
  const ready = warmRelief(motif);
  if (!ready) return;
  // A slow or offline asset must never hold up the vector fallback.
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const source = await Promise.race([
      ready,
      new Promise<false>((resolve) => {
        timer = setTimeout(() => resolve(false), 100);
      }),
    ]);
    if (
      !source ||
      last?.motif !== motif ||
      signal.aborted ||
      !svg.isConnected ||
      svg.closest('[data-closing]')
    )
      return;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const painted = await tintOffThread(motif, canvas, source, palette, signal);
    if (signal.aborted || !svg.isConnected || svg.closest('[data-closing]'))
      return;
    if (!painted && workerOnly) return;
    if (!painted) {
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      const image = await createImageBitmap(source);
      try {
        if (signal.aborted || !svg.isConnected || svg.closest('[data-closing]'))
          return;
        await paintLocalRelief(ctx, image, palette, signal);
        if (signal.aborted || !svg.isConnected || svg.closest('[data-closing]'))
          return;
      } finally {
        image.close();
      }
    }
    canvas.dataset.relief = painted ? 'worker' : 'local';
    return canvas;
  } finally {
    clearTimeout(timer);
  }
}

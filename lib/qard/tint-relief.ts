/** The map holds diffuse, specular and shadow weights, plus the original
 * mask. Reapply the reflected material gradient only on occupied pixels. */
export function tintRelief(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  colours: Uint8ClampedArray,
  firstRow = 0,
) {
  const xStep = (432 * 180) / (width * 100000);
  const yStep = (624 * 260) / (height * 100000);
  for (let i = 0; i < pixels.length; i += 4) {
    if (!pixels[i + 3]) continue;
    const pos = i / 4 + firstRow * width;
    const projection =
      ((pos % width) + 0.5) * xStep +
      (Math.floor(pos / width) + 0.5) * yStep -
      0.2;
    const t = Math.abs(Math.abs(projection - 1) - 0.5);
    // Material stops at .28, .42, .5, mirrored about the centre.
    const start = t < 0.08 ? 8 : 4;
    const mix = t < 0.08 ? t / 0.08 : Math.min(1, (t - 0.08) / 0.14);
    const diffuse = pixels[i] / 255,
      light = pixels[i + 1] / 255,
      shadow = pixels[i + 2] / 255;
    for (let j = 0; j < 3; j++) {
      const body =
        colours[start + j] * (1 - mix) + colours[start - 4 + j] * mix;
      pixels[i + j] =
        body * diffuse + colours[12 + j] * light + colours[16 + j] * shadow;
    }
  }
}

function reliefSource(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  source: ImageBitmap | HTMLImageElement,
  palette: string[],
) {
  const { width, height } = ctx.canvas;
  for (let i = 0; i < palette.length; i++) {
    ctx.fillStyle = palette[i];
    ctx.fillRect(i, 0, 1, 1);
  }
  const colours = ctx.getImageData(0, 0, 5, 1).data;
  ctx.globalCompositeOperation = 'copy';
  ctx.drawImage(source, 0, 0, width, height);
  return colours;
}

export function paintRelief(
  ctx: OffscreenCanvasRenderingContext2D,
  source: ImageBitmap,
  palette: string[],
) {
  const { width, height } = ctx.canvas;
  const colours = reliefSource(ctx, source, palette);
  const map = ctx.getImageData(0, 0, width, height);
  tintRelief(map.data, width, height, colours);
  ctx.putImageData(map, 0, 0);
}

// WebViews without offscreen drawing must share time with input and paint.
// Keep absolute row coordinates so the gradient is identical across strips.
// The canvas is detached until the last strip finishes.
export async function paintLocalRelief(
  ctx: CanvasRenderingContext2D,
  source: ImageBitmap,
  palette: string[],
  signal: AbortSignal,
) {
  const { width, height } = ctx.canvas;
  const channel = new MessageChannel();
  const yieldToBrowser = () =>
    new Promise<void>((resolve) => {
      channel.port1.onmessage = () => resolve();
      channel.port2.postMessage(null);
    });
  try {
    let start = performance.now();
    const colours = reliefSource(ctx, source, palette);
    for (let row = 0; row < height; row += 64) {
      if (performance.now() - start >= 5) {
        await yieldToBrowser();
        start = performance.now();
      }
      if (signal.aborted) return;
      const map = ctx.getImageData(0, row, width, Math.min(64, height - row));
      tintRelief(map.data, width, height, colours, row);
      ctx.putImageData(map, 0, row);
    }
  } finally {
    channel.port1.close();
    channel.port2.close();
  }
}

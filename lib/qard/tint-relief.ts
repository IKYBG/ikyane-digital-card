/** The map holds diffuse, specular and shadow weights, plus the original
 * mask. Reapply the reflected material gradient only on occupied pixels. */
export function tintRelief(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  colours: Uint8ClampedArray,
) {
  const xStep = (432 * 180) / (width * 100000);
  const yStep = (624 * 260) / (height * 100000);
  for (let i = 0; i < pixels.length; i += 4) {
    if (!pixels[i + 3]) continue;
    const pos = i / 4;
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

export function paintRelief(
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
  const map = ctx.getImageData(0, 0, width, height);
  tintRelief(map.data, width, height, colours);
  ctx.putImageData(map, 0, 0);
}

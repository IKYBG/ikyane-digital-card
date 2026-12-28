import { paintRelief } from './tint-relief';

// The tab retains only compressed bytes. One decoded frame lives here until
// the motif changes or the idle worker is terminated.
let current:
  | { motif: string; decoded: Promise<ImageBitmap | null> }
  | undefined;
function decode(motif: string, source: Blob) {
  if (current?.motif === motif) return current.decoded;
  void current?.decoded.then((bitmap) => bitmap?.close());
  const decoded = createImageBitmap(source).catch(() => null);
  current = { motif, decoded };
  return decoded;
}

type Input = { motif: string; source: Blob } & (
  | { id?: undefined }
  | { id: number; width: number; height: number; palette: string[] }
);

self.onmessage = async ({ data }: MessageEvent<Input>) => {
  try {
    const image = await decode(data.motif, data.source);
    if (data.id === undefined) return;
    const { id, width, height, palette } = data;
    if (!image) throw new Error('Decode unavailable');
    const surface = new OffscreenCanvas(width, height);
    const ctx = surface.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas unavailable');
    paintRelief(ctx, image, palette);
    const bitmap = surface.transferToImageBitmap();
    self.postMessage({ id, bitmap }, { transfer: [bitmap] });
  } catch {
    if (data.id !== undefined) self.postMessage({ id: data.id });
  }
};

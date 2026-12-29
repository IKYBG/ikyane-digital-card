import sharp from 'sharp';
import { afterEach, expect, it, vi } from 'vitest';
import { warmRelief } from './ornament-relief';
import { tintRelief } from './tint-relief';
import { ornaments } from './ornaments';
import { tintOffThread } from './relief-thread';

afterEach(() => {
  if (vi.isFakeTimers()) vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('ships a bounded transparent lighting map for every full size motif', async () => {
  for (const { id } of ornaments) {
    if (id === 'none') continue;
    const asset = sharp('public/relief/v1/' + id + '.webp');
    const { width, height, hasAlpha } = await asset.metadata();
    expect(hasAlpha).toBe(true);
    expect(width * height).toBeLessThanOrEqual(3000000);
    const pixels = await asset.resize(128).raw().toBuffer();
    for (let i = 0; i < 4; i++)
      expect(pixels.some((v, j) => j % 4 === i && v > 0)).toBe(true);
  }
});

it('preserves the photo mask and tints metal, highlights and shadows independently', () => {
  const colours = new Uint8ClampedArray([
    40, 50, 60, 255, 90, 120, 125, 255, 175, 190, 205, 255, 240, 245, 255, 255,
    12, 24, 36, 255,
  ]);
  const pixels = new Uint8ClampedArray([
    0, 255, 0, 180, 255, 0, 0, 255, 0, 0, 255, 80,
  ]);
  tintRelief(pixels, 3, 1, colours);
  expect([...pixels]).toEqual([
    240, 245, 255, 180, 40, 50, 60, 255, 12, 24, 36, 80,
  ]);
});

it('loads only the selected map, cancels obsolete downloads and retries after a failure', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('window', {});
  vi.stubGlobal('createImageBitmap', vi.fn());
  const fetchMap = vi
    .fn()
    .mockResolvedValueOnce({ ok: true, blob: () => new Blob() })
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ ok: true, blob: () => new Blob() });
  vi.stubGlobal('fetch', fetchMap);
  expect(warmRelief('none')).toBeUndefined();
  const first = warmRelief('flame');
  expect(warmRelief('flame')).toBe(first);
  await first;
  expect(fetchMap).toHaveBeenCalledOnce();
  expect(await warmRelief('silk')).toBeNull();
  expect(fetchMap.mock.calls[0][1].signal.aborted).toBe(true);
  expect(await warmRelief('silk')).toBeNull();
  expect(fetchMap).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(2000);
  expect(await warmRelief('silk')).toBeInstanceOf(Blob);
  expect(fetchMap).toHaveBeenCalledTimes(3);
});

it('disposes late results without painting a closed card and stops idle workers', async () => {
  vi.useFakeTimers();
  const stop = vi.fn(),
    close = vi.fn();
  const worker = { terminate: stop, postMessage: vi.fn(), onmessage: vi.fn() };
  vi.stubGlobal(
    'Worker',
    class {
      constructor() {
        return worker;
      }
    },
  );
  vi.stubGlobal('OffscreenCanvas', class {});
  vi.stubGlobal('createImageBitmap', vi.fn());
  const signal = new AbortController();
  const target = { width: 64, height: 100, getContext: vi.fn() };
  const job = tintOffThread(
    'flame',
    target as unknown as HTMLCanvasElement,
    new Blob(),
    [],
    signal.signal,
  );
  const { id } = worker.postMessage.mock.calls[0][0];
  signal.abort();
  expect(await job).toBe(false);
  worker.onmessage({ data: { id, bitmap: { close } } });
  expect(close).toHaveBeenCalledOnce();
  expect(target.getContext).not.toHaveBeenCalled();
  vi.advanceTimersByTime(15000);
  expect(stop).toHaveBeenCalledOnce();
});

it('keeps every channel identical when the main thread tints in strips', () => {
  const width = 39,
    height = 155;
  const colors = Uint8ClampedArray.from(
    { length: 20 },
    (_, i) => (i * 31) % 256,
  );
  const whole = Uint8ClampedArray.from(
    { length: width * height * 4 },
    (_, i) => (i * 11) % 251,
  );
  const split = whole.slice();
  tintRelief(whole, width, height, colors);
  for (let row = 0; row < height; row += 64) {
    tintRelief(
      split.subarray(row * width * 4, (row + 64) * width * 4),
      width,
      height,
      colors,
      row,
    );
  }
  expect(split).toEqual(whole);
});

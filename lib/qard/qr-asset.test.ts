import { afterEach, expect, it, vi } from 'vitest';
import { cachedQR, prepareQR } from './qr-asset';
const draw = vi.hoisted(() => vi.fn());
vi.mock('qrcode', () => ({ default: { toCanvas: draw } }));
afterEach(() => vi.unstubAllGlobals());

it('shares a single PNG between views, invalidates a changed address and retries failures', async () => {
  vi.stubGlobal('document', {
    createElement: () => ({
      toBlob: (done: (b: Blob) => void) => done(new Blob(['qr'])),
    }),
  });
  vi.stubGlobal(
    'FileReader',
    class {
      result = 'data:image/png;base64,cXI=';
      onload?: () => void;
      readAsDataURL() {
        this.onload?.();
      }
    },
  );
  const a = prepareQR('/u/a', 'a');
  expect(prepareQR('/u/a', 'a')).toBe(a);
  expect(cachedQR('/u/a')).toBeNull();
  const first = await a;
  expect(cachedQR('/u/a')).toBe(first);
  expect(first.file.name).toBe('qard-a-qr.png');
  expect(draw).toHaveBeenCalledOnce();
  draw.mockRejectedValueOnce(new Error('interrupted'));
  await expect(prepareQR('/u/b', 'b')).rejects.toThrow('interrupted');
  expect(cachedQR('/u/a')).toBeNull();
  expect(cachedQR('/u/b')).toBeNull();
  expect((await prepareQR('/u/b', 'b')).file.name).toBe('qard-b-qr.png');
  expect(draw).toHaveBeenCalledTimes(3);
});

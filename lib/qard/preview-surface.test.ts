import * as relief from './ornament-relief';
import { describe, expect, it } from 'vitest';
import {
  ornamentTextureSize,
  preparePreviewSurface,
  primePreviewSurface,
  copyOrnament,
  recoverHomeOrnament,
} from './preview-surface';

describe('prepared preview texture', () => {
  it('retains native phone sharpness without unbounded DPR allocations', () => {
    expect(ornamentTextureSize(400, 600, 3)).toEqual({
      width: 1200,
      height: 1800,
    });
    const large = ornamentTextureSize(1000, 2000, 4);
    expect(large.width * large.height).toBeLessThanOrEqual(3_000_000);
    expect(large.width / large.height).toBeCloseTo(0.5, 2);
    expect(ornamentTextureSize(400, 600, 1)).toEqual({
      width: 800,
      height: 1200,
    });
  });
  it('does not require a canvas or image decoder for a card without ornament', async () => {
    const root = { querySelectorAll: () => [] } as unknown as HTMLElement;
    const controller = new AbortController();
    const restore = await preparePreviewSurface(root, controller.signal);
    controller.abort();
    expect(() => restore()).not.toThrow();
  });
  it('does no DOM measurement or style resolution on a cold opening', async () => {
    const inspect = vi.fn(() => {
      throw new Error('Unnecessary DOM work');
    });
    const root = { querySelectorAll: inspect } as unknown as HTMLElement;
    await preparePreviewSurface(root, new AbortController().signal, {
      cacheOnly: true,
    });
    expect(inspect).not.toHaveBeenCalled();
  });
  it('does not allocate an image after cancellation', async () => {
    const controller = new AbortController();
    controller.abort();
    const root = {
      querySelectorAll: () => [{ clientWidth: 360, clientHeight: 520 }],
    } as unknown as HTMLElement;
    await expect(
      preparePreviewSurface(root, controller.signal),
    ).resolves.toBeTypeOf('function');
  });
});

// Exercise resource lifetime with a decoder, not a canvas implementation.
import { afterEach, beforeEach, vi } from 'vitest';
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.advanceTimersByTime(60_000);
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function surfaceFixture(fails = false) {
  const clone = {
    removeAttribute: vi.fn(),
    setAttribute: vi.fn(),
    querySelectorAll: () => [],
    style: { setProperty: vi.fn() },
  };
  const svg = {
    clientWidth: 360,
    clientHeight: 520,
    isConnected: true,
    closest: () => null,
    cloneNode: () => clone,
    querySelectorAll: () => [],
    hasAttribute: () => false,
    getAttribute: () => 'metal',
    style: { cssText: '', display: '', getPropertyValue: () => '' },
    dataset: { ornament: 'silk' },
    after: vi.fn(),
  };
  const canvas = {
    width: 0,
    height: 0,
    style: {},
    dataset: {},
    setAttribute: vi.fn(),
    remove: vi.fn(),
    getContext: () => ({ drawImage: vi.fn() }),
  };
  vi.stubGlobal('getComputedStyle', () => ({
    getPropertyValue: () => 'black',
  }));
  vi.stubGlobal(
    'XMLSerializer',
    class {
      serializeToString() {
        return '<svg/>';
      }
    },
  );
  vi.stubGlobal('window', { devicePixelRatio: 3 });
  vi.stubGlobal('document', { createElement: () => canvas });
  const revoke = vi.fn();
  vi.stubGlobal('URL', {
    createObjectURL: () => 'blob:ornament',
    revokeObjectURL: revoke,
  });
  vi.stubGlobal(
    'Image',
    class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(value: string) {
        if (value)
          queueMicrotask(() => (fails ? this.onerror?.() : this.onload?.()));
      }
    },
  );
  return {
    svg,
    canvas,
    revoke,
    clone,
    root: { querySelectorAll: () => [svg] } as unknown as HTMLElement,
  };
}
describe('preview texture lifetime', () => {
  it('retains one detached texture for reopening, then releases it after expiry', async () => {
    const s = surfaceFixture();
    const controller = new AbortController();
    const restore = await preparePreviewSurface(s.root, controller.signal);
    expect(s.svg.style.display).toBe('none');
    expect(s.svg.after).toHaveBeenCalledWith(s.canvas);
    expect(s.canvas.width * s.canvas.height).toBeLessThanOrEqual(3_000_000);
    expect(s.revoke).toHaveBeenCalledWith('blob:ornament');
    // Inherited defaults must not override a <use> material in its instance tree.
    expect(s.clone.style.setProperty).not.toHaveBeenCalled();
    expect(s.clone.removeAttribute).toHaveBeenCalledWith('data-motion');
    controller.abort();
    expect(s.svg.style.display).toBe('');
    expect(s.canvas.width).toBeGreaterThan(0);
    vi.advanceTimersByTime(60_000);
    expect(s.canvas.width).toBe(0);
    restore();
    expect(s.canvas.remove).toHaveBeenCalledOnce();
  });
  it('leaves the live vector visible and revokes URLs if the decoder fails', async () => {
    const s = surfaceFixture(true);
    const controller = new AbortController();
    await preparePreviewSurface(s.root, controller.signal);
    expect(s.svg.after).not.toHaveBeenCalled();
    expect(s.svg.style.display).toBe('');
    expect(s.revoke).toHaveBeenCalledWith('blob:ornament');
    controller.abort();
  });
});

it('opens with live vectors if serialization is unavailable', async () => {
  const s = surfaceFixture();
  vi.stubGlobal(
    'XMLSerializer',
    class {
      serializeToString() {
        throw new Error('unavailable');
      }
    },
  );
  const controller = new AbortController();
  await expect(
    preparePreviewSurface(s.root, controller.signal),
  ).resolves.toBeTypeOf('function');
  expect(s.svg.style.display).toBe('');
  controller.abort();
});

it('does no decoding on the opening path and reuses the prepared texture', async () => {
  const s = surfaceFixture();
  const opening = new AbortController();
  await preparePreviewSurface(s.root, opening.signal, { cacheOnly: true });
  expect(s.svg.after).not.toHaveBeenCalled();
  expect(s.revoke).not.toHaveBeenCalled();
  opening.abort();
  const resting = new AbortController();
  await preparePreviewSurface(s.root, resting.signal);
  expect(s.svg.after).toHaveBeenCalledOnce();
  resting.abort();
  const reopened = new AbortController();
  await preparePreviewSurface(s.root, reopened.signal, { cacheOnly: true });
  expect(s.svg.after).toHaveBeenCalledTimes(2);
  expect(s.revoke).toHaveBeenCalledOnce();
  reopened.abort();
});

it('restores the menu snapshot when the texture expires during a long visit', async () => {
  const s = surfaceFixture();
  const original = new AbortController();
  await preparePreviewSurface(s.root, original.signal);
  const snapshot = {
    ...s.canvas,
    style: {},
    dataset: {},
  } as unknown as HTMLCanvasElement;
  copyOrnament(s.canvas as unknown as HTMLCanvasElement, snapshot);
  original.abort();
  vi.advanceTimersByTime(61_000);
  expect(s.canvas.width).toBe(0);
  recoverHomeOrnament({
    querySelector: () => snapshot,
  } as unknown as HTMLElement);
  const returning = new AbortController();
  await preparePreviewSurface(s.root, returning.signal, { cacheOnly: true });
  expect(s.svg.after).toHaveBeenLastCalledWith(snapshot);
  expect(snapshot.dataset.ornamentTexture).toBe('restored');
  expect(s.revoke).toHaveBeenCalledOnce();
  returning.abort();
});
it('keeps the home frame visible while Style releases its own texture', async () => {
  const home = surfaceFixture();
  const first = new AbortController();
  await preparePreviewSurface(home.root, first.signal);
  const target = { ...home.canvas, style: {}, dataset: {} };
  const snapshot = {
    ...home.canvas,
    isConnected: true,
    cloneNode: () => target,
  } as unknown as HTMLCanvasElement;
  copyOrnament(home.canvas as unknown as HTMLCanvasElement, snapshot);
  first.abort();
  const style = surfaceFixture();
  style.svg.clientWidth = 290;
  vi.stubGlobal(
    'XMLSerializer',
    class {
      serializeToString(node: unknown) {
        return node === style.clone ? '<svg width="1044"/>' : '<svg/>';
      }
    },
  );
  const editing = new AbortController();
  await preparePreviewSurface(style.root, editing.signal);
  recoverHomeOrnament({
    querySelector: () => snapshot,
  } as unknown as HTMLElement);
  editing.abort();
  const returning = new AbortController();
  await preparePreviewSurface(home.root, returning.signal, { cacheOnly: true });
  expect(home.svg.after).toHaveBeenLastCalledWith(target);
  expect(snapshot.width).toBeGreaterThan(0);
  returning.abort();
});
it('does not reuse lighting after the palette or geometry changes', async () => {
  const s = surfaceFixture();
  const first = new AbortController();
  await preparePreviewSurface(s.root, first.signal);
  first.abort();
  vi.stubGlobal(
    'XMLSerializer',
    class {
      serializeToString() {
        return '<svg fill="red"/>';
      }
    },
  );
  const second = new AbortController();
  await preparePreviewSurface(s.root, second.signal, { cacheOnly: true });
  expect(s.svg.after).toHaveBeenCalledOnce();
  expect(s.canvas.width).toBeGreaterThan(0);
  // Inspect the old surface at allocation time, before the fixture reuses it.
  const allocate = vi.fn(() => {
    expect(s.canvas.width).toBe(0);
    return s.canvas;
  });
  vi.stubGlobal('document', { createElement: allocate });
  await preparePreviewSurface(s.root, second.signal);
  expect(allocate).toHaveBeenCalledOnce();
  expect(s.revoke).toHaveBeenCalledTimes(2);
  second.abort();
});

it('never starts a lighting pass while the dialog is closing', async () => {
  const s = surfaceFixture();
  Object.assign(s.root, { dataset: { closing: 'true' } });
  const controller = new AbortController();
  await preparePreviewSurface(s.root, controller.signal);
  expect(s.svg.after).not.toHaveBeenCalled();
  expect(s.revoke).not.toHaveBeenCalled();
  controller.abort();
});

it('joins an idle worker paint if the preview opens before its texture is ready', async () => {
  const view = surfaceFixture();
  const controller = new AbortController();
  const probe = new AbortController();
  vi.spyOn(relief, 'reliefPalette').mockReturnValue(['a', 'b', 'c', 'd', 'e']);
  let finish!: (canvas: HTMLCanvasElement) => void;
  const worker = vi.spyOn(relief, 'renderRelief').mockImplementation(
    () =>
      new Promise<HTMLCanvasElement>((resolve) => {
        finish = resolve;
      }),
  );
  const warm = primePreviewSurface(
    view.svg as unknown as SVGSVGElement,
    probe.signal,
  );
  const open = preparePreviewSurface(view.root, controller.signal);
  expect(worker).toHaveBeenCalledOnce();
  expect(worker.mock.calls[0].at(-1)).toBe(true);
  expect(view.svg.after).not.toHaveBeenCalled();
  finish(view.canvas as unknown as HTMLCanvasElement);
  await Promise.all([warm, open]);
  expect(view.svg.after).toHaveBeenCalledWith(view.canvas);
  expect(worker).toHaveBeenCalledOnce();
  controller.abort();
  probe.abort();
});

it('does not attach a late idle texture after a cancelled preview', async () => {
  const view = surfaceFixture();
  vi.spyOn(relief, 'reliefPalette').mockReturnValue(['1', '2', '3', '4', '5']);
  const worker = vi
    .spyOn(relief, 'renderRelief')
    .mockResolvedValue(view.canvas as unknown as HTMLCanvasElement);
  const probe = new AbortController();
  const warm = primePreviewSurface(
    view.svg as unknown as SVGSVGElement,
    probe.signal,
  );
  probe.abort();
  await warm;
  const controller = new AbortController();
  await preparePreviewSurface(view.root, controller.signal, {
    cacheOnly: true,
  });
  expect(worker).toHaveBeenCalledOnce();
  expect(view.svg.after).not.toHaveBeenCalled();
  controller.abort();
});

import { afterEach, expect, it, vi } from 'vitest';
const h = vi.hoisted(() => ({
  effect: null as null | (() => () => void),
  prepare: vi.fn(async (_root: HTMLElement, _signal: AbortSignal) => () => {}),
}));
vi.mock('react', () => ({
  useLayoutEffect: (fn: () => () => void) => {
    h.effect = fn;
  },
}));
vi.mock('@/lib/qard/preview-surface', () => ({
  preparePreviewSurface: h.prepare,
}));
import { usePreviewTexture } from './usePreviewTexture';
function TextureFixture(warm = false) {
  vi.useFakeTimers();
  let visibility: (entries: unknown[]) => void = () => {};
  let resize: (entries: unknown[]) => void = () => {};
  let mutate: (records: unknown[]) => void = () => {};
  class ElementStub {
    matches() {
      return false;
    }
    querySelector() {
      return null;
    }
  }
  class SvgStub extends ElementStub {}
  vi.stubGlobal('Element', ElementStub);
  vi.stubGlobal('SVGElement', SvgStub);
  vi.stubGlobal('document', { documentElement: new ElementStub() });
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(fn: typeof visibility) {
        visibility = fn;
      }
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(fn: typeof resize) {
        resize = fn;
      }
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    'MutationObserver',
    class {
      constructor(fn: typeof mutate) {
        mutate = fn;
      }
      observe() {}
      disconnect() {}
    },
  );
  usePreviewTexture(
    {
      current: {
        dataset: {},
        querySelector: () => (warm ? new ElementStub() : null),
      } as unknown as HTMLElement,
    },
    {},
  );
  const cleanup = h.effect!();
  return {
    cleanup,
    visible: (isIntersecting: boolean) => visibility([{ isIntersecting }]),
    resize: (width: number) =>
      resize([{ contentRect: { width, height: 500 } }]),
    trace: () => mutate([{ target: new SvgStub(), addedNodes: [] }]),
    canvas: () =>
      mutate([{ target: new ElementStub(), addedNodes: [new ElementStub()] }]),
  };
}
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  h.prepare.mockClear();
});
it('keeps a warm ornament in place from the first render', () => {
  const s = TextureFixture(true);
  expect(h.prepare).toHaveBeenCalledOnce();
  const signal = h.prepare.mock.calls[0][1] as AbortSignal;
  vi.advanceTimersByTime(450);
  expect(h.prepare).toHaveBeenCalledOnce();
  expect(signal.aborted).toBe(false);
  s.cleanup();
  expect(signal.aborted).toBe(true);
});
it('coalesces the initial resize into the first frame and ignores its own canvas insertion', () => {
  const s = TextureFixture();
  s.resize(320);
  vi.advanceTimersByTime(15);
  expect(h.prepare).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(h.prepare).toHaveBeenCalledOnce();
  s.canvas();
  vi.advanceTimersByTime(1000);
  expect(h.prepare).toHaveBeenCalledOnce();
  s.cleanup();
});
it('aborts stale textures on size/trace changes and on unmount', () => {
  const s = TextureFixture();
  s.resize(320);
  vi.advanceTimersByTime(450);
  const signal = h.prepare.mock.calls[0][1] as AbortSignal;
  s.resize(320);
  expect(signal.aborted).toBe(false);
  s.trace();
  expect(signal.aborted).toBe(true);
  vi.advanceTimersByTime(450);
  const next = h.prepare.mock.calls[1][1] as AbortSignal;
  s.cleanup();
  expect(next.aborted).toBe(true);
});
it('does not prepare a card removed during its entrance', () => {
  const s = TextureFixture();
  s.cleanup();
  vi.advanceTimersByTime(1000);
  expect(h.prepare).not.toHaveBeenCalled();
});

it('defers lighting offscreen and bakes the latest size once on return', () => {
  const s = TextureFixture();
  s.visible(false);
  s.resize(280);
  s.trace();
  vi.advanceTimersByTime(900);
  expect(h.prepare).not.toHaveBeenCalled();
  s.visible(true);
  vi.advanceTimersByTime(450);
  expect(h.prepare).toHaveBeenCalledOnce();
  s.cleanup();
});
it('preserves the prepared layer across a scroll out and back', () => {
  const s = TextureFixture();
  vi.advanceTimersByTime(60);
  s.visible(false);
  s.visible(true);
  vi.advanceTimersByTime(60);
  expect(h.prepare).toHaveBeenCalledOnce();
  s.cleanup();
});

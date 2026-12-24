import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const h = vi.hoisted(() => ({
  effects: [] as Array<() => (() => void) | undefined>,
  trace: null as unknown,
  load: vi.fn(),
  cached: vi.fn(),
  set: vi.fn(),
}));
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  memo: (component: unknown) => component,
  useId: () => 'ornament-test',
  useState: (initial: unknown) => [initial === false ? false : h.trace, h.set],
  useRef: () => ({ current: {} }),
  useEffect: (fn: () => (() => void) | undefined) => h.effects.push(fn),
}));
vi.mock('motion/react', () => ({ useReducedMotion: () => false }));
vi.mock('@/lib/qard/ornament-traces', () => ({
  loadTrace: h.load,
  cachedTrace: h.cached,
}));
import { CardOrnament } from './CardOrnament';
beforeEach(() => {
  h.trace = null;
  h.effects = [];
  h.load.mockReset().mockResolvedValue({ outline: 'M0 0', geometry: '' });
  h.cached.mockReset();
  h.set.mockReset();
});
afterEach(() => vi.unstubAllGlobals());
describe('style gallery loading', () => {
  it('defers even cached thumbnails until near the viewport, then disconnects', async () => {
    let intersect!: (entries: { isIntersecting: boolean }[]) => void;
    const disconnect = vi.fn(),
      observe = vi.fn();
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        disconnect = disconnect;
        observe = observe;
        constructor(callback: typeof intersect) {
          intersect = callback;
        }
      },
    );
    h.cached.mockReturnValue({ outline: 'M0 0', geometry: '' });
    const svg = renderToStaticMarkup(
      createElement(CardOrnament, {
        motif: 'flame',
        thumbnail: true,
        still: true,
      }),
    );
    expect(svg).toContain('<svg');
    expect(svg).not.toContain('<path');
    const cleanup = h.effects[0]();
    expect(observe).toHaveBeenCalledOnce();
    intersect([{ isIntersecting: false }]);
    expect(h.load).not.toHaveBeenCalled();
    intersect([{ isIntersecting: true }]);
    await Promise.resolve();
    expect(h.load).toHaveBeenCalledExactlyOnceWith('flame');
    expect(disconnect).toHaveBeenCalled();
    expect(h.set).toHaveBeenCalledOnce();
    h.trace = h.set.mock.calls[0][0];
    const html = renderToStaticMarkup(
      createElement(CardOrnament, {
        motif: 'flame',
        thumbnail: true,
        still: true,
      }),
    );
    expect(html.match(/<use /g)).toHaveLength(1);
    expect(html.match(/<linearGradient /g)).toHaveLength(1);
    expect(html).not.toContain('<filter');
    expect(html).not.toContain('<mask');
    cleanup?.();
  });
  it('does not delay full cards and ignores an import completed after unmount', async () => {
    await CardOrnament({ motif: 'flame', still: true });
    const cleanup = h.effects[0]();
    expect(h.load).toHaveBeenCalledExactlyOnceWith('flame');
    cleanup?.();
    await Promise.resolve();
    expect(h.set).not.toHaveBeenCalled();
  });
  it('loads thumbnails normally when IntersectionObserver is unavailable', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    await CardOrnament({ motif: 'silk', thumbnail: true, still: true });
    h.effects[0]();
    await Promise.resolve();
    expect(h.load).toHaveBeenCalledExactlyOnceWith('silk');
    expect(h.set).toHaveBeenCalledOnce();
  });
});

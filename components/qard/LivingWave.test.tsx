import { afterEach, describe, expect, it, vi } from 'vitest';

const hooks = vi.hoisted(() => ({
  node: { dataset: {} as Record<string, string> },
  effect: null as null | (() => () => void),
}));
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useRef: () => ({ current: hooks.node }),
  useEffect: (effect: () => () => void) => {
    hooks.effect = effect;
  },
}));
import { LivingWave } from './LivingWave';

function mount(hidden = false) {
  hooks.node = { dataset: {} };
  const page = Object.assign(new EventTarget(), { hidden });
  const remove = vi.spyOn(page, 'removeEventListener');
  const frame = vi.fn();
  const media = vi.fn();
  let visibility!: (entries: { isIntersecting: boolean }[]) => void;
  const disconnect = vi.fn();
  const observe = vi.fn();
  vi.stubGlobal('document', page);
  vi.stubGlobal('requestAnimationFrame', frame);
  vi.stubGlobal('matchMedia', media);
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: typeof visibility) {
        visibility = callback;
      }
      observe = observe;
      disconnect = disconnect;
    },
  );
  LivingWave({});
  const cleanup = hooks.effect!();
  return {
    page,
    frame,
    media,
    cleanup,
    disconnect,
    observe,
    remove,
    intersect: (visible: boolean) => visibility([{ isIntersecting: visible }]),
    hide: (hidden: boolean) => {
      page.hidden = hidden;
      page.dispatchEvent(new Event('visibilitychange'));
    },
    active: () => hooks.node.dataset.waveActive,
  };
}
afterEach(() => vi.unstubAllGlobals());

describe('wave resource lifecycle', () => {
  it('only runs while the contour is visible in an active tab', () => {
    const wave = mount();
    expect(wave.observe).toHaveBeenCalledWith(hooks.node);
    expect(wave.active()).not.toBe('true');
    wave.intersect(true);
    expect(wave.active()).toBe('true');
    wave.hide(true);
    expect(wave.active()).toBe('false');
    wave.hide(false);
    expect(wave.active()).toBe('true');
    wave.intersect(false);
    expect(wave.active()).toBe('false');
    wave.hide(true);
    wave.hide(false);
    expect(wave.active()).toBe('false');
    wave.cleanup();
  });
  it('does not start in a background tab or schedule JavaScript animation frames', () => {
    const wave = mount(true);
    wave.intersect(true);
    expect(wave.active()).toBe('false');
    wave.hide(false);
    expect(wave.active()).toBe('true');
    expect(wave.frame).not.toHaveBeenCalled();
    // Touch/pointer type is no longer used as a reason to remove the wave.
    expect(wave.media).not.toHaveBeenCalled();
    wave.cleanup();
  });
  it('pauses and releases observation/listeners when navigating away', () => {
    const wave = mount();
    wave.intersect(true);
    wave.cleanup();
    expect(wave.active()).toBe('false');
    expect(wave.disconnect).toHaveBeenCalledOnce();
    expect(wave.remove).toHaveBeenCalledWith(
      'visibilitychange',
      expect.any(Function),
    );
    wave.hide(false);
    expect(wave.active()).toBe('false');
  });
});

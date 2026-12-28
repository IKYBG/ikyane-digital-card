import { createElement } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const hooks = vi.hoisted(() => ({
  effect: undefined as (() => (() => void) | void) | undefined,
  root: undefined as unknown,
}));
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useRef: () => ({ current: hooks.root }),
  useEffect: (effect: typeof hooks.effect) => {
    hooks.effect = effect;
  },
}));
vi.mock('@/lib/qard/particle-image-renderer', () => ({
  createParticleImage: vi.fn(),
}));

import { createParticleImage } from '@/lib/qard/particle-image-renderer';
import { ParticleImage } from './ParticleImage';

const create = vi.mocked(createParticleImage);
let cleanups: (() => void)[] = [];

function setup() {
  const renderer = { dispose: vi.fn(), resize: vi.fn(), setPlaying: vi.fn() };
  create.mockReturnValue(renderer);
  const events = new Map<string, () => void>();
  const canvas = { addEventListener: vi.fn(), removeEventListener: vi.fn() };
  const image = {
    complete: true,
    naturalWidth: 1200,
    currentSrc: '/portrait.webp',
  };
  const root = {
    dataset: {} as Record<string, string>,
    querySelector: (selector: string) =>
      selector === 'canvas' ? canvas : image,
    closest: () => root,
    addEventListener: (name: string, callback: () => void) =>
      events.set(name, callback),
    removeEventListener: vi.fn(),
  };
  hooks.root = root;
  const motion = {
    matches: false,
    addEventListener: (_: string, fn: () => void) => events.set('motion', fn),
    removeEventListener: vi.fn(),
  };
  const document = {
    hidden: false,
    querySelector: vi.fn((): object | null => null),
    addEventListener: (name: string, fn: () => void) => events.set(name, fn),
    removeEventListener: vi.fn(),
  };
  let intersect: (entries: { isIntersecting: boolean }[]) => void;
  const disconnect = vi.fn();
  vi.stubGlobal('window', { matchMedia: () => motion });
  vi.stubGlobal('document', document);
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: typeof intersect) {
        intersect = callback;
      }
      observe() {}
      disconnect = disconnect;
    },
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect = disconnect;
    },
  );
  ParticleImage({ children: createElement('picture') });
  const cleanup = hooks.effect!()!;
  cleanups.push(cleanup);
  return {
    root,
    image,
    motion,
    document,
    renderer,
    disconnect,
    cleanup,
    visible: (value: boolean) => intersect([{ isIntersecting: value }]),
    event: (name: string) => events.get(name)!(),
  };
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  cleanups.forEach((cleanup) => cleanup());
  cleanups = [];
  vi.unstubAllGlobals();
});

it('loads only while visible, pauses offscreen and releases the GPU for reduced motion', async () => {
  const s = setup();
  expect(create).not.toHaveBeenCalled();
  s.visible(true);
  await vi.dynamicImportSettled();
  expect(create).toHaveBeenCalledOnce();
  expect(s.root.dataset.particleReady).toBe('true');
  s.visible(false);
  expect(s.renderer.setPlaying).toHaveBeenLastCalledWith(false);
  s.visible(true);
  expect(s.renderer.setPlaying).toHaveBeenLastCalledWith(true);
  s.document.hidden = true;
  s.event('visibilitychange');
  expect(s.renderer.setPlaying).toHaveBeenLastCalledWith(false);
  s.motion.matches = true;
  s.event('motion');
  expect(s.renderer.dispose).toHaveBeenCalledOnce();
  expect(s.root.dataset.particleReady).toBe('false');
});

it('keeps the photograph when WebGL is unavailable and cancels late initialization after unmount', async () => {
  const fallback = setup();
  create.mockReturnValue(undefined);
  fallback.visible(true);
  await vi.dynamicImportSettled();
  expect(fallback.root.dataset.particleReady).toBe('false');

  create.mockClear();
  const stale = setup();
  stale.visible(true);
  stale.cleanup();
  await vi.dynamicImportSettled();
  expect(create).not.toHaveBeenCalled();
  expect(stale.disconnect).toHaveBeenCalledTimes(2);
});

it('replaces the sampled texture after the browser selects a new responsive source', async () => {
  const s = setup();
  s.visible(true);
  await vi.dynamicImportSettled();
  s.image.currentSrc = '/landscape.webp';
  s.event('load');
  await vi.dynamicImportSettled();
  expect(s.renderer.dispose).toHaveBeenCalledOnce();
  expect(create).toHaveBeenCalledTimes(2);
  expect(s.root.dataset.particleReady).toBe('true');
});

it('suspends the photo behind a modal and resumes without rebuilding it', async () => {
  const s = setup();
  s.visible(true);
  await vi.dynamicImportSettled();
  s.document.querySelector.mockReturnValue({});
  s.event('toggle');
  expect(s.renderer.setPlaying).toHaveBeenLastCalledWith(false);
  s.document.querySelector.mockReturnValue(null);
  s.event('toggle');
  expect(s.renderer.setPlaying).toHaveBeenLastCalledWith(true);
  expect(create).toHaveBeenCalledOnce();
});

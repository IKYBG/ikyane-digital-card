import { afterEach, expect, it, vi } from 'vitest';
const hooks = vi.hoisted(() => ({
  effects: [] as (() => void | (() => void))[],
  path: '/dashboard',
}));
vi.mock('react', () => ({
  useSyncExternalStore: (
    _subscribe: unknown,
    _get: unknown,
    server: () => null,
  ) => server(),
  useLayoutEffect: (fn: () => void | (() => void)) => hooks.effects.push(fn),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => hooks.path,
  useRouter: () => ({ back: vi.fn(), replace: vi.fn() }),
}));
import { NativeViewport } from './NativeViewport';
afterEach(() => {
  hooks.effects.length = 0;
  vi.unstubAllGlobals();
});
it('does not change Safari or the previous inset-based native build', () => {
  for (const userAgent of ['Safari', 'Qard-iOS/0.1']) {
    vi.stubGlobal('navigator', { userAgent });
    NativeViewport();
    expect(hooks.effects.pop()?.()).toBeUndefined();
  }
});
it('keeps the dock with hardware keyboards, hides it for the software keyboard and cleans up', () => {
  class Field {
    isContentEditable = false;
    matches() {
      return true;
    }
  }
  const dataset: Record<string, string> = {};
  const listeners = new Map<string, () => void>();
  const viewport = {
    height: 844,
    scale: 1,
    addEventListener: (key: string, fn: () => void) => listeners.set(key, fn),
    removeEventListener: vi.fn(),
  };
  const postMessage = vi.fn(async () => ({}));
  vi.stubGlobal('HTMLElement', Field);
  vi.stubGlobal('navigator', { userAgent: 'AppleWebKit Qard-iOS/0.2' });
  vi.stubGlobal('window', {
    innerHeight: 844,
    visualViewport: viewport,
    webkit: { messageHandlers: { qard: { postMessage } } },
  });
  const doc = {
    documentElement: { dataset },
    activeElement: new Field(),
    addEventListener: (key: string, fn: () => void) => listeners.set(key, fn),
    removeEventListener: vi.fn(),
  };
  vi.stubGlobal('document', doc);
  NativeViewport();
  const cleanup = hooks.effects[0]();
  expect(dataset.nativeIos).toBe('true');
  expect(dataset.nativeKeyboard).toBe('false');
  expect(postMessage).toHaveBeenCalledWith({ action: 'chrome', light: true });
  viewport.height = 500;
  listeners.get('resize')?.();
  expect(dataset.nativeKeyboard).toBe('true');
  viewport.scale = 2;
  listeners.get('resize')?.();
  expect(dataset.nativeKeyboard).toBe('false');
  if (typeof cleanup === 'function') cleanup();
  expect(dataset.nativeIos).toBe('true');
  expect(dataset.nativeChrome).toBe('dark');
  expect(dataset.nativeKeyboard).toBeUndefined();
  expect(viewport.removeEventListener).toHaveBeenCalled();
});

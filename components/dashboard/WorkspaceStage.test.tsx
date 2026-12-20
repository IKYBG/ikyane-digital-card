import { afterEach, describe, expect, it, vi } from 'vitest';

const hooks = vi.hoisted(() => ({
  refs: [] as unknown[],
  effect: null as null | (() => () => void),
  reduced: false,
}));
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useRef: () => ({ current: hooks.refs.shift() }),
  useLayoutEffect: (fn: () => () => void) => {
    hooks.effect = fn;
  },
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard/appearance',
}));
vi.mock('motion/react', () => ({ useReducedMotion: () => hooks.reduced }));
vi.mock('./WorkspaceSkeleton', () => ({ WorkspaceSkeleton: () => null }));
vi.mock('@/components/qard/MotionProvider', () => ({
  useAuthArrival: () => null,
}));
import { WorkspaceStage } from './WorkspaceStage';

function setup(reduced = false) {
  let notify = () => {};
  let fallbacks: unknown[] = [];
  const animation = () => ({
    cancel: vi.fn(),
    onfinish: null as null | (() => void),
  });
  const content = {
    querySelectorAll: () => fallbacks,
    parentElement: { setAttribute: vi.fn() },
    dataset: {},
    animate: vi.fn(animation),
  };
  const overlay = { replaceChildren: vi.fn(), animate: vi.fn(animation) };
  const clone = {};
  const fallback = { getClientRects: () => [1], cloneNode: () => clone };
  vi.stubGlobal(
    'MutationObserver',
    class {
      constructor(fn: () => void) {
        notify = fn;
      }
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  hooks.refs = [content, overlay, '/dashboard/appearance', false];
  hooks.reduced = reduced;
  WorkspaceStage({ children: null });
  const cleanup = hooks.effect!();
  return {
    content,
    overlay,
    clone,
    cleanup,
    notify: () => notify(),
    load: () => {
      fallbacks = [fallback];
      notify();
    },
    settle: () => {
      fallbacks = [];
      notify();
    },
  };
}

afterEach(() => vi.unstubAllGlobals());
describe('workspace loading handoff', () => {
  it('crossfades each same-URL loading cycle but never replays on ordinary edits', () => {
    const s = setup();
    expect(s.content.animate).not.toHaveBeenCalled();
    s.load();
    s.settle();
    expect(s.overlay.replaceChildren).toHaveBeenLastCalledWith(s.clone);
    expect(s.content.animate).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ opacity: 0 }),
        expect.objectContaining({ opacity: 1 }),
      ]),
      expect.objectContaining({ duration: 240 }),
    );
    s.notify();
    expect(s.content.animate).toHaveBeenCalledTimes(1);
    s.overlay.animate.mock.results[0].value.onfinish!();
    expect(s.overlay.replaceChildren).toHaveBeenLastCalledWith();
    s.load();
    s.settle();
    expect(s.content.animate).toHaveBeenCalledTimes(2);
    s.cleanup();
    expect(s.content.animate.mock.results[1].value.cancel).toHaveBeenCalled();
  });
  it('respects reduced motion without leaving an outgoing layer', () => {
    const s = setup(true);
    s.load();
    s.settle();
    expect(s.content.animate).not.toHaveBeenCalled();
    expect(s.overlay.animate).not.toHaveBeenCalled();
    s.cleanup();
    expect(s.overlay.replaceChildren).toHaveBeenLastCalledWith();
  });
});

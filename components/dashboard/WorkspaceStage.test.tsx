import { afterEach, describe, expect, it, vi } from 'vitest';

const hooks = vi.hoisted(() => ({
  refs: [] as unknown[],
  effect: null as null | (() => () => void),
  report: null as null | ((loading: boolean) => void),
  reduced: false,
}));
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useRef: () => ({ current: hooks.refs.shift() }),
  useCallback: (fn: unknown) => fn,
  useContext: () => hooks.report,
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
import { WorkspaceStage, WorkspaceLoading } from './WorkspaceStage';

function setup(reduced = false, previousPath = '/dashboard/appearance') {
  const frames = new Map<number, FrameRequestCallback>();
  let frameId = 0;
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
    frames.set(++frameId, fn);
    return frameId;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  const observer = vi.fn();
  vi.stubGlobal('MutationObserver', observer);
  const content = {
    parentElement: { setAttribute: vi.fn() },
    animate: vi.fn(() => ({ cancel: vi.fn() })),
  };
  hooks.refs = [
    content,
    false,
    null,
    0,
    previousPath === '/dashboard/appearance',
    previousPath,
    0,
  ];
  hooks.reduced = reduced;
  const view = WorkspaceStage({ children: null });
  hooks.report = view.props.value;
  const cleanup = hooks.effect!();
  return {
    content,
    observer,
    cleanup,
    frames,
    paint: () => {
      const pending = [...frames.values()];
      frames.clear();
      pending.forEach((fn) => fn(0));
    },
    load: () => {
      WorkspaceLoading();
      return hooks.effect!();
    },
  };
}
afterEach(() => vi.unstubAllGlobals());
describe('workspace loading handoff', () => {
  it('reveals only after a loading boundary leaves, including a same-URL refresh', () => {
    const s = setup();
    const finishLoading = s.load();
    s.paint();
    expect(s.content.animate).not.toHaveBeenCalled();
    expect(s.content.parentElement.setAttribute).toHaveBeenLastCalledWith(
      'aria-busy',
      'true',
    );
    finishLoading();
    s.paint();
    expect(s.content.animate).toHaveBeenCalledTimes(1);
    expect(s.content.parentElement.setAttribute).toHaveBeenLastCalledWith(
      'aria-busy',
      'false',
    );
    const nextLoading = s.load();
    nextLoading();
    s.paint();
    expect(s.content.animate).toHaveBeenCalledTimes(2);
    expect(s.content.animate).toHaveBeenLastCalledWith(
      [
        { opacity: 0.35, transform: 'translate3d(0, 8px, 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' },
      ],
      expect.objectContaining({ duration: 220 }),
    );
    s.cleanup();
    expect(s.content.animate.mock.results[1].value.cancel).toHaveBeenCalled();
  });
  it('does not watch style mutations or run an idle animation loop', () => {
    const s = setup();
    s.paint();
    expect(s.observer).not.toHaveBeenCalled();
    expect(s.frames.size).toBe(0);
    for (let frame = 0; frame < 60; frame++) s.paint();
    expect(s.content.animate).toHaveBeenCalledTimes(1);
    s.cleanup();
  });
  it('cancels a pending reveal on unmount', () => {
    const s = setup();
    s.cleanup();
    s.paint();
    expect(s.content.animate).not.toHaveBeenCalled();
  });
  it('respects reduced motion while releasing the busy state', () => {
    const s = setup(true);
    const finishLoading = s.load();
    finishLoading();
    s.paint();
    expect(s.content.animate).not.toHaveBeenCalled();
    expect(s.content.parentElement.setAttribute).toHaveBeenLastCalledWith(
      'aria-busy',
      'false',
    );
    s.cleanup();
  });
});

describe('sidebar slide direction', () => {
  it.each([
    ['/dashboard/editor', 'translate3d(12px, 0, 0)'],
    ['/dashboard/settings', 'translate3d(-12px, 0, 0)'],
  ])(
    'slides from the correct side when arriving from %s',
    (previous, transform) => {
      const s = setup(false, previous);
      // The direction must survive a loading boundary before the page is ready.
      const loaded = s.load();
      s.paint();
      expect(s.content.animate).not.toHaveBeenCalled();
      loaded();
      s.paint();
      expect(s.content.animate).toHaveBeenLastCalledWith(
        [
          { opacity: 0.35, transform },
          { opacity: 1, transform: 'translate3d(0, 0, 0)' },
        ],
        expect.objectContaining({ duration: 220 }),
      );
      // A same-page refresh should not repeat the previous navigation direction.
      const refreshed = s.load();
      refreshed();
      s.paint();
      expect(s.content.animate).toHaveBeenLastCalledWith(
        [
          { opacity: 0.35, transform: 'translate3d(0, 8px, 0)' },
          { opacity: 1, transform: 'translate3d(0, 0, 0)' },
        ],
        expect.objectContaining({ duration: 220 }),
      );
      s.cleanup();
    },
  );
  it('respects reduced motion for a sidebar navigation too', () => {
    const s = setup(true, '/dashboard/editor');
    s.paint();
    expect(s.content.animate).not.toHaveBeenCalled();
    s.cleanup();
  });
});

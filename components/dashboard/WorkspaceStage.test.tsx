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
import {
  WorkspaceStage,
  WorkspaceLoading,
  WorkspaceReady,
} from './WorkspaceStage';

function setup(
  reduced = false,
  previousPath = '/dashboard/appearance',
  blockCount = 0,
) {
  const frames = new Map<number, () => void>();
  let frameId = 0;
  vi.stubGlobal('queueMicrotask', (fn: () => void) => {
    frames.set(++frameId, fn);
    return frameId;
  });
  vi.stubGlobal('requestAnimationFrame', vi.fn());
  const observer = vi.fn();
  vi.stubGlobal('MutationObserver', observer);
  const blocks = Array.from({ length: blockCount }, () => ({
    animate: vi.fn(() => ({ cancel: vi.fn() })),
  }));
  const content = {
    querySelectorAll: vi.fn(() => blocks),
    parentElement: { setAttribute: vi.fn() },
    animate: vi.fn(() => ({ cancel: vi.fn() })),
  };
  hooks.refs = [
    content,
    false,
    [],
    0,
    previousPath === '/dashboard/appearance',
    '/dashboard/appearance',
    null,
    previousPath === '/dashboard/appearance' ? null : previousPath,
  ];
  hooks.reduced = reduced;
  const view = WorkspaceStage({ children: null });
  const reportLoading = view.props.value;
  const reportReady = view.props.children.props.value;
  const cleanup = hooks.effect!();
  const ready = (route = '/dashboard/appearance') => reportReady(route);
  ready();
  return {
    content,
    blocks,
    observer,
    cleanup,
    frames,
    ready,
    paint: () => {
      const pending = [...frames.values()];
      frames.clear();
      pending.forEach((fn) => fn());
    },
    load: () => {
      hooks.report = reportLoading;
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
    // Refreshing unchanged content must not cancel/replay a zero-distance slide.
    expect(s.content.animate).toHaveBeenCalledTimes(1);
    s.cleanup();
    expect(s.content.animate.mock.results[0].value.cancel).toHaveBeenCalled();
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
  it('waits for the actual destination rather than consuming the slide on old content', () => {
    const s = setup(false, '/dashboard');
    s.ready('/dashboard');
    s.paint();
    expect(s.content.animate).not.toHaveBeenCalled();
    s.ready();
    s.paint();
    expect(s.content.animate).toHaveBeenCalledOnce();
    s.ready();
    s.paint();
    expect(s.content.animate).toHaveBeenCalledOnce();
    expect(
      s.content.animate.mock.results[0].value.cancel,
    ).not.toHaveBeenCalled();
    s.cleanup();
  });
  it('reports the resolved page route from the page marker', () => {
    const report = vi.fn();
    hooks.report = report;
    WorkspaceReady({ route: '/dashboard/appearance' });
    hooks.effect!();
    expect(report).toHaveBeenCalledWith('/dashboard/appearance');
  });
  it.each([
    ['/dashboard/editor', 'translate3d(24px, 0, 0)'],
    ['/dashboard/settings', 'translate3d(-24px, 0, 0)'],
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
        [{ transform }, { transform: 'translate3d(0, 0, 0)' }],
        expect.objectContaining({
          duration: 460,
          easing: 'cubic-bezier(.22, .75, .2, 1)',
        }),
      );
      // A same-page refresh should not repeat the previous navigation direction.
      const refreshed = s.load();
      refreshed();
      s.paint();
      expect(s.content.animate).toHaveBeenCalledTimes(1);
      s.cleanup();
    },
  );
  it('coalesces repeated loading commits before paint without an rAF or a second slide', () => {
    const s = setup(false, '/dashboard');
    const loaded = s.load();
    loaded();
    const loadedAgain = s.load();
    loadedAgain();
    s.paint();
    expect(s.content.animate).toHaveBeenCalledOnce();
    expect(requestAnimationFrame).not.toHaveBeenCalled();
    s.cleanup();
  });
  it('respects reduced motion for a sidebar navigation too', () => {
    const s = setup(true, '/dashboard/editor');
    s.paint();
    expect(s.content.animate).not.toHaveBeenCalled();
    s.cleanup();
  });
});

describe('first dashboard arrival', () => {
  it('reveals ready sections in order once, with a bounded compositor-only sequence', () => {
    const s = setup(false, '/dashboard/appearance', 8);
    const loaded = s.load();
    s.paint();
    expect(
      s.blocks.every((block) => block.animate.mock.calls.length === 0),
    ).toBe(true);
    loaded();
    s.paint();
    expect(s.content.animate).not.toHaveBeenCalled();
    s.blocks.slice(0, 6).forEach((block, index) => {
      expect(block.animate).toHaveBeenCalledWith(
        [
          {
            opacity: 0,
            transform: `translate3d(0, ${index === 0 ? 8 : 18}px, 0)`,
          },
          { opacity: 1, transform: 'translate3d(0, 0, 0)' },
        ],
        {
          duration: index === 0 ? 700 : 860,
          delay: index * 120,
          easing: 'cubic-bezier(.22, .65, .25, 1)',
          fill: 'backwards',
        },
      );
    });
    expect(s.blocks[6].animate).not.toHaveBeenCalled();
    const refreshed = s.load();
    s.blocks.slice(0, 6).forEach((block) => {
      expect(block.animate.mock.results[0].value.cancel).toHaveBeenCalledOnce();
    });
    refreshed();
    s.paint();
    expect(s.content.animate).not.toHaveBeenCalled();
    expect(s.content.querySelectorAll).toHaveBeenCalledOnce();
    s.cleanup();
  });
  it('never hides sections when reduced motion is enabled', () => {
    const s = setup(true, '/dashboard/appearance', 3);
    s.paint();
    expect(s.content.querySelectorAll).not.toHaveBeenCalled();
    expect(
      s.blocks.every((block) => block.animate.mock.calls.length === 0),
    ).toBe(true);
    s.cleanup();
  });
});

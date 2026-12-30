import { afterEach, describe, expect, it, vi } from 'vitest';

const hooks = vi.hoisted(() => ({
  refs: [] as unknown[],
  effect: null as null | (() => () => void),
  report: null as null | ((loading: boolean) => void),
  reduced: false,
  path: '/dashboard/appearance',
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
  usePathname: () => hooks.path,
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
  fromHistory = false,
  path = '/dashboard/appearance',
) {
  hooks.path = path;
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
    animate: vi.fn(() => ({ cancel: vi.fn(), pause: vi.fn() })),
  }));
  const content = {
    querySelectorAll: vi.fn(() => blocks),
    querySelector: vi.fn(),
    parentElement: { setAttribute: vi.fn(), append: vi.fn() },
    animate: vi.fn(() => ({ cancel: vi.fn(), pause: vi.fn() })),
  };
  hooks.refs = [
    content,
    false,
    [],
    0,
    previousPath === path,
    path,
    null,
    previousPath === path ? null : previousPath,
    fromHistory || previousPath === path ? null : path,
    null,
  ];
  hooks.reduced = reduced;
  const view = WorkspaceStage({ children: null });
  const reportLoading = view.props.value;
  const reportReady = view.props.children.props.value;
  const cleanup = hooks.effect!();
  const ready = (route = path) => reportReady(route);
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
  it.each(['/dashboard/links', '/dashboard/appearance'])(
    'dissolves a visible placeholder in place after %s',
    async (previous) => {
      const s = setup(false, previous, 0, true);
      const layer = {
        className: '',
        removeAttribute: vi.fn(),
        remove: vi.fn(),
        animate: vi.fn(() => ({
          cancel: vi.fn(),
          finished: Promise.resolve(),
        })),
      };
      s.content.querySelector.mockReturnValue({
        dataset: { loadingPath: '/dashboard/appearance' },
        cloneNode: () => layer,
      });
      const leave = s.load();
      leave();
      s.paint();
      expect(s.content.parentElement.append).toHaveBeenCalledWith(layer);
      expect(s.content.animate).not.toHaveBeenCalled();
      expect(layer.animate).toHaveBeenCalledWith(
        [{ opacity: 1 }, { opacity: 0 }],
        expect.objectContaining({ duration: 230 }),
      );
      await Promise.resolve();
      expect(layer.remove).toHaveBeenCalledOnce();
      s.cleanup();
    },
  );
  it('never overlays placeholders from an interrupted navigation', () => {
    const s = setup(false, '/dashboard/links', 0, true);
    s.content.querySelector.mockReturnValue({
      dataset: { loadingPath: '/dashboard/menu' },
    });
    const leave = s.load();
    leave();
    s.paint();
    expect(s.content.parentElement.append).not.toHaveBeenCalled();
    expect(s.content.animate).toHaveBeenCalledOnce();
    s.cleanup();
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

describe('in-place workspace navigation', () => {
  it.each([
    ['/dashboard/menu', '/dashboard/qr', 'translate3d(0, 12svh, 0)', 350],
    ['/dashboard', '/dashboard/menu', 'scale(0.42)', 350],
  ] as const)(
    'uses the detail transition from %s to %s',
    (from, to, start, duration) => {
      const s = setup(false, from, 0, false, to);
      s.ready();
      s.paint();
      expect(s.content.animate).toHaveBeenCalledWith(
        expect.arrayContaining([expect.objectContaining({ transform: start })]),
        expect.objectContaining({
          duration,
          easing: expect.any(String),
        }),
      );
      s.cleanup();
    },
  );
  it.each(['/dashboard', '/dashboard/editor', '/dashboard/settings'])(
    'reveals Style once from %s, including through Suspense',
    (previous) => {
      const s = setup(false, previous);
      const loaded = s.load();
      s.paint();
      loaded();
      s.paint();
      const again = s.load();
      again();
      s.ready();
      s.paint();
      expect(s.content.animate).toHaveBeenCalledTimes(1);
      expect(s.content.animate).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            transform: 'translate3d(0, 12svh, 0)',
          }),
          expect.objectContaining({ transform: 'translate3d(0, 0, 0)' }),
        ]),
        expect.objectContaining({
          duration: 350,
          easing: expect.any(String),
        }),
      );
      expect(s.content.parentElement.setAttribute).toHaveBeenLastCalledWith(
        'aria-busy',
        'false',
      );
      s.cleanup();
    },
  );
  it('reports the resolved page route', () => {
    const report = vi.fn();
    hooks.report = report;
    WorkspaceReady({ route: '/dashboard/appearance' });
    hooks.effect!();
    expect(report).toHaveBeenCalledWith('/dashboard/appearance');
  });
});

describe('first dashboard arrival', () => {
  it.each([true, false])(
    'settles all home blocks once with a shared rhythm, skeleton present %s',
    (withSkeleton) => {
      const s = setup(false, '/dashboard', 5, false, '/dashboard');
      const layer = {
        removeAttribute: vi.fn(),
        remove: vi.fn(),
        animate: vi.fn(() => ({
          cancel: vi.fn(),
          finished: Promise.resolve(),
        })),
      };
      if (withSkeleton) {
        s.content.querySelector.mockReturnValue({
          dataset: { loadingPath: '/dashboard' },
          cloneNode: () => layer,
        });
        const leave = s.load();
        s.paint();
        expect(s.content.querySelectorAll).not.toHaveBeenCalled();
        leave();
      }
      s.paint();
      expect(layer.animate).toHaveBeenCalledTimes(withSkeleton ? 1 : 0);
      s.ready();
      s.paint();
      s.blocks.forEach((block, index) => {
        expect(block.animate).toHaveBeenCalledExactlyOnceWith(
          expect.any(Array),
          expect.objectContaining({ duration: 540, delay: index * 52 }),
        );
        expect(
          block.animate.mock.results[0].value.pause,
        ).toHaveBeenCalledOnce();
      });
      s.cleanup();
    },
  );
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
            transform: 'translate3d(0, 12px, 0) scale(.96)',
          },
          { transform: 'translate3d(0, 0, 0) scale(1)' },
        ],
        {
          duration: 350,
          delay: index * 24,
          easing: 'cubic-bezier(0.243,0.584,0.201,1)',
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

it('resets the section scroll before sliding and releases ambient motion on cancellation', () => {
  const scrollTo = vi.fn();
  const dataset: Record<string, string> = {};
  vi.stubGlobal('window', { scrollTo });
  vi.stubGlobal('document', { documentElement: { dataset } });
  const s = setup(false, '/dashboard/links');
  s.paint();
  expect(scrollTo).toHaveBeenCalledWith({
    top: 0,
    left: 0,
    behavior: 'instant',
  });
  expect(scrollTo.mock.invocationCallOrder[0]).toBeLessThan(
    s.content.animate.mock.invocationCallOrder[0],
  );
  expect(dataset.workspaceMoving).toBe('true');
  s.cleanup();
  expect(dataset.workspaceMoving).toBeUndefined();
});

it('preserves the browser history scroll position on a return navigation', () => {
  const scrollTo = vi.fn();
  vi.stubGlobal('window', { scrollTo });
  vi.stubGlobal('document', { documentElement: { dataset: {} } });
  const s = setup(false, '/dashboard/menu', 0, true);
  s.paint();
  expect(scrollTo).not.toHaveBeenCalled();
  expect(s.content.animate).toHaveBeenCalledOnce();
  s.cleanup();
});

it.each([
  ['/dashboard/menu', '/dashboard'],
  ['/dashboard/settings', '/dashboard/menu'],
  ['/dashboard/analytics', '/dashboard'],
  ['/dashboard/friends', '/dashboard'],
])('leaves the destination still on %s → %s', (from, to) => {
  const s = setup(false, from, 3, false, to);
  s.paint();
  expect(s.content.animate).not.toHaveBeenCalled();
  for (const block of s.blocks) expect(block.animate).not.toHaveBeenCalled();
  s.cleanup();
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';

type DialogView = {
  onCancel: (event: {
    preventDefault: () => void;
    stopPropagation: () => void;
  }) => void;
  onClick: (event: {
    target: unknown;
    currentTarget: { contains: (element: unknown) => boolean };
  }) => void;
  animate: unknown;
  transition: { duration: number };
  'data-transitioning'?: boolean;
  onAnimationComplete: (target: { opacity: number }) => void;
};

const hooks = vi.hoisted(() => ({
  refs: [] as unknown[],
  effects: [] as (() => void | (() => void))[],
  setters: [] as ReturnType<typeof vi.fn>[],
  states: [] as boolean[],
  reduced: false,
  present: true,
  prepare: vi.fn(async () => () => {}),
}));
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useRef: () => ({ current: hooks.refs.shift() }),
  useState: () => [hooks.states.shift(), hooks.setters.shift()],
  useEffect: (fn: () => void | (() => void)) => hooks.effects.push(fn),
}));
vi.mock('react-dom', () => ({ createPortal: (element: unknown) => element }));
vi.mock('motion/react-m', () => ({ dialog: 'dialog', div: 'div' }));
vi.mock('motion/react', () => ({
  useReducedMotion: () => hooks.reduced,
  usePresence: () => [hooks.present, vi.fn()],
}));
vi.mock('@/lib/qard/preview-surface', () => ({
  preparePreviewSurface: hooks.prepare,
}));
import { QardDialog } from './QardDialog';

function setup({
  shown = false,
  reduced = false,
  surface = true as boolean | 'panel',
  settled = false,
  surfaceReady = true,
  sheet = false as boolean | 'full',
  present = true,
  prepareBeforeReveal = false,
} = {}) {
  const frames = new Map<number, FrameRequestCallback>();
  let id = 0;
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
    frames.set(++id, fn);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (key: number) => frames.delete(key));
  class ElementStub {
    isConnected = true;
    focus = vi.fn();
  }
  vi.stubGlobal('HTMLElement', ElementStub);
  const trigger = new ElementStub();
  vi.stubGlobal('document', {
    activeElement: trigger,
    body: {},
    removeEventListener: vi.fn(),
  });
  const dialog = {
    dataset: {} as DOMStringMap,
    showModal: vi.fn(),
    focus: vi.fn(),
    open: true,
    close: vi.fn(),
  };
  const setShown = vi.fn(),
    setSettled = vi.fn();
  hooks.effects = [];
  hooks.refs = [dialog, () => {}];
  hooks.states = [shown, settled];
  hooks.setters = [setShown, setSettled];
  hooks.reduced = reduced;
  hooks.present = present;
  const onClose = vi.fn();
  const result = QardDialog({
    children: null,
    label: 'Preview',
    onClose,
    dismissOnBackdrop: true,
    surfaceMotion: surface,
    surfaceReady,
    prepareBeforeReveal,
    sheetMotion: sheet,
    footer: sheet === true ? 'stationary dock' : undefined,
  }) as unknown as ReactElement<{
    children: [unknown, ReactElement<DialogView>];
  }>;
  hooks.effects[0]();
  const cleanup = hooks.effects[1]() as () => void;
  const host = result.props.children[1];
  const surfaceElement = surface
    ? (
        host.props as unknown as {
          children: ReactElement<{
            children: ReactElement<{ children: ReactElement<DialogView>[] }>[];
          }>;
        }
      ).children.props.children[0].props.children[1]
    : host;
  return {
    dialog,
    trigger,
    setShown,
    setSettled,
    cleanup,
    frames,
    props: surfaceElement.props,
    host: host.props,
    onClose,
    paint: () => {
      const batch = [...frames.values()];
      frames.clear();
      batch.forEach((fn) => fn(0));
    },
  };
}
afterEach(() => {
  vi.unstubAllGlobals();
  hooks.prepare.mockReset();
  hooks.prepare.mockResolvedValue(() => {});
});
describe('native preview entrance', () => {
  it('keeps the native host still and starts without waiting for new lighting', async () => {
    const s = setup();
    expect(s.dialog.showModal).toHaveBeenCalledOnce();
    expect(s.setShown).not.toHaveBeenCalled();
    s.paint();
    expect(s.setShown).not.toHaveBeenCalled();
    s.paint();
    expect(hooks.prepare).toHaveBeenCalledWith(
      s.dialog,
      expect.any(AbortSignal),
      { cacheOnly: true },
    );
    expect(s.setShown).not.toHaveBeenCalled();
    await Promise.resolve();
    await Promise.resolve();
    s.paint();
    expect(s.host.animate).toEqual({ opacity: 1 });
    expect(s.setShown).toHaveBeenCalledWith(true);
    expect(s.frames.size).toBe(0);
    s.cleanup();
    expect(s.dialog.close).toHaveBeenCalledOnce();
    expect(s.trigger.focus).toHaveBeenCalledOnce();
  });
  it('cancels pending preparation when the preview unmounts', async () => {
    const s = setup();
    s.paint();
    s.paint();
    s.cleanup();
    await Promise.resolve();
    await Promise.resolve();
    s.paint();
    expect(s.setShown).not.toHaveBeenCalled();
  });
  it('does not resume ornament motion for the preparation animation', () => {
    const s = setup({ shown: true });
    s.props.onAnimationComplete({ opacity: 0.01 });
    expect(s.setSettled).not.toHaveBeenCalled();
    s.props.onAnimationComplete({ opacity: 1 });
    expect(s.setSettled).toHaveBeenCalledWith(true);
    s.cleanup();
  });
  it('keeps reduced motion spatially still and other dialogs untransformed', () => {
    const s = setup({ reduced: true });
    expect(s.props.animate).toEqual({ opacity: 1 });
    expect(s.props.transition.duration).toBe(0);
    expect(s.host['data-transitioning']).toBeUndefined();
    s.cleanup();
    const ordinary = setup({ surface: false });
    expect(ordinary.props.animate).toEqual({ opacity: 1 });
    expect(ordinary.frames.size).toBe(0);
    ordinary.cleanup();
  });
});

it('schedules new lighting only after entrance, cancelling idle work on unmount', () => {
  const request = vi.fn(() => 7),
    cancel = vi.fn();
  vi.stubGlobal('window', {
    requestIdleCallback: request,
    cancelIdleCallback: cancel,
  });
  const entering = setup();
  expect(hooks.effects[2]()).toBeUndefined();
  expect(request).not.toHaveBeenCalled();
  entering.cleanup();
  const resting = setup({ shown: true, settled: true });
  const cleanup = hooks.effects[2]() as () => void;
  expect(request).toHaveBeenCalledOnce();
  expect(hooks.prepare).not.toHaveBeenCalled();
  cleanup();
  expect(cancel).toHaveBeenCalledWith(7);
  resting.cleanup();
});

it('waits for a late motif only for lighting, never for opening', async () => {
  const s = setup({ shown: true, settled: true, surfaceReady: false });
  expect(hooks.effects[2]()).toBeUndefined();
  s.paint();
  s.paint();
  await Promise.resolve();
  await Promise.resolve();
  s.paint();
  expect(s.setShown).toHaveBeenCalledWith(true);
  expect(hooks.prepare).toHaveBeenCalledWith(
    s.dialog,
    expect.any(AbortSignal),
    { cacheOnly: true },
  );
  s.cleanup();
});

it('keeps the sheet host and its dock opaque while only the content exits', () => {
  const s = setup({ surface: false, sheet: true, present: false });
  const host = s.host as typeof s.host & {
    initial: unknown;
    exit: unknown;
    children: ReactElement<{
      children: ReactElement<{ className: string }>[];
    }>;
  };
  expect(host.initial).toBe(false);
  expect(host.animate).toEqual({ opacity: 1 });
  expect(host.exit).toBeUndefined();
  const [veil, content, footer] = host.children.props.children;
  expect(veil.props.className).toBe('link-sheet-veil');
  expect(content.props.className).toBe('q-dialog-content');
  expect(footer).toBe('stationary dock');
  s.cleanup();
});

it('keeps the full contact sheet opaque and holds its native modal for the fading veil', () => {
  const s = setup({ surface: false, sheet: 'full', present: false });
  const host = s.host as typeof s.host & {
    initial: unknown;
    children: ReactElement<{
      children: ReactElement<{
        initial: { opacity: number };
        animate: { opacity: number };
        exit: { opacity: number };
        transition: { duration: number };
        className: string;
      }>[];
    }>;
  };
  const [veil, content] = host.children.props.children;
  expect(host.initial).toBe(false);
  expect(veil.props.initial.opacity).toBe(0);
  expect(veil.props.animate.opacity).toBe(1);
  expect(veil.props.exit.opacity).toBe(0);
  expect(veil.props.transition.duration).toBe(0.23);
  expect(content.props.className).toBe('q-dialog-content');
  expect(content.props.initial).toBeUndefined();
  s.cleanup();
});

it('reveals the real preview only after its complete material is prepared', async () => {
  let finish!: (restore: () => void) => void;
  hooks.prepare.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const s = setup({ prepareBeforeReveal: true });
  expect(s.props.animate).toMatchObject({ opacity: 0 });
  s.paint();
  expect(hooks.prepare).toHaveBeenCalledWith(
    s.dialog,
    expect.any(AbortSignal),
    { cacheOnly: false },
  );
  expect(s.setShown).not.toHaveBeenCalled();
  finish(() => {});
  await Promise.resolve();
  await Promise.resolve();
  expect(s.frames.size).toBe(0);
  expect(s.setShown).toHaveBeenCalledWith(true);
  // No second lighting pass can change the material after the entrance.
  expect(hooks.effects[2]()).toBeUndefined();
  s.cleanup();
});

it('also waits for the final material with reduced motion, without spatial movement', () => {
  const s = setup({ prepareBeforeReveal: true, reduced: true });
  expect(s.props.animate).toEqual({ opacity: 0, transform: 'none' });
  s.cleanup();
  const ready = setup({
    prepareBeforeReveal: true,
    reduced: true,
    shown: true,
  });
  expect(ready.props.animate).toEqual({ opacity: 1 });
  expect(ready.props.transition.duration).toBe(0);
  ready.cleanup();
});

it('does not reveal a prepared preview after it has been closed', async () => {
  let finish!: (restore: () => void) => void;
  hooks.prepare.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const s = setup({ prepareBeforeReveal: true });
  s.paint();
  s.paint();
  s.cleanup();
  finish(() => {});
  await Promise.resolve();
  await Promise.resolve();
  s.paint();
  expect(s.setShown).not.toHaveBeenCalled();
});

it('opens a simple panel without card lighting or a frame delay', () => {
  const s = setup({ surface: 'panel', shown: true, settled: true });
  expect(s.frames.size).toBe(0);
  expect(s.props.animate).toMatchObject({ opacity: 1 });
  expect(hooks.effects[2]()).toBeUndefined();
  expect(hooks.prepare).not.toHaveBeenCalled();
  s.cleanup();
});

it('starts the editor after the native dialog is open and resets it on cleanup', () => {
  const s = setup({ surface: false, sheet: true });
  expect(s.dialog.dataset.entered).toBeUndefined();
  s.paint();
  expect(s.dialog.dataset.entered).toBe('true');
  s.cleanup();
  expect(s.dialog.dataset.entered).toBeUndefined();
});

it('keeps the parent sheet open when the nested preview is dismissed', () => {
  const { host, onClose, cleanup } = setup({ surface: false, sheet: 'full' });
  const target = { hasAttribute: () => true };
  host.onClick({ currentTarget: { contains: () => false }, target });
  expect(onClose).not.toHaveBeenCalled();
  const event = { preventDefault: vi.fn(), stopPropagation: vi.fn() };
  host.onCancel(event);
  expect(event.stopPropagation).toHaveBeenCalledOnce();
  expect(event.preventDefault).toHaveBeenCalledOnce();
  expect(onClose).toHaveBeenCalledOnce();
  cleanup();
});

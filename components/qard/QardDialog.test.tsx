import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';

type DialogView = {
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
}));
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useRef: () => ({ current: hooks.refs.shift() }),
  useState: () => [hooks.states.shift(), hooks.setters.shift()],
  useEffect: (fn: () => void | (() => void)) => hooks.effects.push(fn),
}));
vi.mock('react-dom', () => ({ createPortal: (element: unknown) => element }));
vi.mock('motion/react', () => ({
  motion: { dialog: 'dialog', div: 'div' },
  useReducedMotion: () => hooks.reduced,
  useIsPresent: () => true,
}));
import { QardDialog } from './QardDialog';

function setup({ shown = false, reduced = false, surface = true } = {}) {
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
    showModal: vi.fn(),
    focus: vi.fn(),
    open: true,
    close: vi.fn(),
  };
  const setShown = vi.fn(),
    setSettled = vi.fn();
  hooks.effects = [];
  hooks.refs = [dialog, () => {}];
  hooks.states = [shown, false];
  hooks.setters = [setShown, setSettled];
  hooks.reduced = reduced;
  const result = QardDialog({
    children: null,
    label: 'Preview',
    onClose: vi.fn(),
    surfaceMotion: surface,
  }) as unknown as ReactElement<{
    children: [unknown, ReactElement<DialogView>];
  }>;
  hooks.effects[0]();
  const cleanup = hooks.effects[1]() as () => void;
  return {
    dialog,
    trigger,
    setShown,
    setSettled,
    cleanup,
    frames,
    props: result.props.children[1].props,
    paint: () => {
      const batch = [...frames.values()];
      frames.clear();
      batch.forEach((fn) => fn(0));
    },
  };
}
afterEach(() => vi.unstubAllGlobals());
describe('native preview entrance', () => {
  it('opens the native top layer before releasing entrance after a paint', () => {
    const s = setup();
    expect(s.dialog.showModal).toHaveBeenCalledOnce();
    expect(s.setShown).not.toHaveBeenCalled();
    s.paint();
    expect(s.setShown).not.toHaveBeenCalled();
    s.paint();
    expect(s.setShown).toHaveBeenCalledWith(true);
    expect(s.frames.size).toBe(0);
    s.cleanup();
    expect(s.dialog.close).toHaveBeenCalledOnce();
    expect(s.trigger.focus).toHaveBeenCalledOnce();
  });
  it('cancels the queued entrance if the preview unmounts immediately', () => {
    const s = setup();
    s.paint();
    s.cleanup();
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
    expect(s.props['data-transitioning']).toBeUndefined();
    s.cleanup();
    const ordinary = setup({ surface: false });
    expect(ordinary.props.animate).toEqual({ opacity: 1 });
    expect(ordinary.frames.size).toBe(0);
    ordinary.cleanup();
  });
});

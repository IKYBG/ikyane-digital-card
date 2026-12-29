import type { ReactElement } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useRef: (value: unknown) => ({ current: value }),
  useState: () => [false, vi.fn()],
  useEffect: () => {},
}));
vi.mock('motion/react-m', () => ({ div: 'div', span: 'span' }));
vi.mock('motion/react', () => ({
  useReducedMotion: () => false,
  useMotionValue: (initial: number) => {
    let value = initial;
    const listeners: ((next: number) => void)[] = [];
    return {
      get: () => value,
      set: (next: number) => {
        value = next;
        listeners.forEach((fn) => fn(next));
      },
      on: (_: string, fn: (next: number) => void) => listeners.push(fn),
    };
  },
  useMotionValueEvent: (
    value: { on: (name: string, fn: unknown) => void },
    name: string,
    fn: unknown,
  ) => value.on(name, fn),
  useTransform: () => 0,
  animate: (value: { set: (next: number) => void }, target: number) => {
    value.set(target);
    return { stop: () => {} };
  },
}));
import { SlideCommit } from './SlideCommit';

type View = { ref: { current: unknown }; children: ReactElement[] };
type Thumb = {
  ref: { current: unknown };
  onPointerDown: (event: unknown) => void;
  onPointerMove: (event: unknown) => void;
  onPointerUp: (event: unknown) => void;
  onPointerCancel: () => void;
  onKeyDown: (event: unknown) => void;
};
function setup(confirm = vi.fn<() => void | Promise<void>>()) {
  const view = SlideCommit({
    label: 'Retour au profil',
    onConfirm: confirm,
  }) as ReactElement<View>;
  const control = view.props.children[2].props as Thumb;
  view.props.ref.current = {
    clientWidth: 300,
    getBoundingClientRect: () => ({ width: 315 }),
  };
  const capture = {
    focus: vi.fn(),
    setPointerCapture: vi.fn(),
    hasPointerCapture: () => true,
    releasePointerCapture: vi.fn(),
  };
  control.ref.current = { offsetWidth: 44, setAttribute: vi.fn() };
  const event = (x = 10, y = 10, id = 1) => ({
    clientX: x,
    clientY: y,
    pointerId: id,
    isPrimary: true,
    button: 0,
    currentTarget: capture,
    stopPropagation: vi.fn(),
  });
  return { view, control, event, confirm };
}
beforeEach(() => vi.clearAllMocks());

it('commits exactly once after a complete drag, accounting for the tilted visual width', () => {
  const s = setup(
    vi.fn<() => void | Promise<void>>(() => new Promise<void>(() => {})),
  );
  s.control.onPointerDown(s.event());
  s.control.onPointerMove(s.event(270));
  s.control.onPointerUp(s.event(270));
  const click = s.view.props.children[0].props as { onClick: () => void };
  click.onClick();
  // The pending turn must also block another keyboard activation.
  s.control.onKeyDown({
    key: 'Enter',
    preventDefault() {},
    stopPropagation() {},
  });
  expect(s.confirm).toHaveBeenCalledExactlyOnceWith('slider');
});
it('uses the release position when the last move was coalesced or reversed', () => {
  const fast = setup();
  fast.control.onPointerDown(fast.event());
  fast.control.onPointerMove(fast.event(170));
  fast.control.onPointerUp(fast.event(270));
  expect(fast.confirm).toHaveBeenCalledExactlyOnceWith('slider');

  const reversed = setup();
  reversed.control.onPointerDown(reversed.event());
  reversed.control.onPointerMove(reversed.event(270));
  reversed.control.onPointerUp(reversed.event(180));
  expect(reversed.confirm).not.toHaveBeenCalled();
});
it('distinguishes a direct press from a slider release', () => {
  const s = setup();
  const button = s.view.props.children[0].props as { onClick: () => void };
  button.onClick();
  expect(s.confirm).toHaveBeenCalledExactlyOnceWith('button');
});
it('does not turn on a short drag, a vertical scroll or a cancelled pointer', () => {
  for (const reason of ['short', 'vertical', 'cancel']) {
    const s = setup();
    s.control.onPointerDown(s.event());
    s.control.onPointerMove(s.event(reason === 'short' ? 45 : 270, 10));
    if (reason === 'cancel') s.control.onPointerCancel();
    if (reason === 'vertical') s.control.onPointerMove(s.event(14, 110));
    s.control.onPointerUp(s.event(45));
    expect(s.confirm).not.toHaveBeenCalled();
  }
});
it('ignores a second pointer and preserves the native button and keyboard alternative', async () => {
  const s = setup();
  s.control.onPointerDown({ ...s.event(), isPrimary: false });
  s.control.onPointerMove(s.event(270));
  s.control.onPointerUp(s.event(270));
  expect(s.confirm).not.toHaveBeenCalled();
  s.control.onKeyDown({
    key: 'Enter',
    preventDefault() {},
    stopPropagation() {},
  });
  expect(s.confirm).toHaveBeenCalledExactlyOnceWith('button');
  await Promise.resolve();
  expect(s.view.props.children[0].type).toBe('button');
});

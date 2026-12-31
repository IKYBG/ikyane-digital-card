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
function setup(confirm = vi.fn<() => void | Promise<void>>(), reverse = false) {
  const view = SlideCommit({
    label: 'Retour au profil',
    reverse,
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
it('commits only right to left on the reverse face', () => {
  const s = setup(undefined, true);
  s.control.onPointerDown(s.event(20));
  s.control.onPointerUp(s.event(275));
  expect(s.confirm).not.toHaveBeenCalled();
  s.control.onPointerDown(s.event(275));
  s.control.onPointerUp(s.event(20));
  expect(s.confirm).toHaveBeenCalledExactlyOnceWith('slider');
});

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
it('accepts a deliberate shorter slide but respects a last-moment reversal', () => {
  const steady = setup();
  steady.control.onPointerDown(steady.event());
  steady.control.onPointerUp(steady.event(202, 25));
  expect(steady.confirm).toHaveBeenCalledExactlyOnceWith('slider');
  const swift = setup();
  swift.control.onPointerDown({ ...swift.event(), timeStamp: 20 });
  swift.control.onPointerUp({ ...swift.event(129, 22), timeStamp: 210 });
  expect(swift.confirm).toHaveBeenCalledExactlyOnceWith('slider');
  const reversed = setup();
  reversed.control.onPointerDown({ ...reversed.event(), timeStamp: 20 });
  reversed.control.onPointerMove(reversed.event(272));
  reversed.control.onPointerUp({ ...reversed.event(203), timeStamp: 240 });
  expect(reversed.confirm).not.toHaveBeenCalled();
});
it('does not turn a cancelled drag over the label into a native click', () => {
  const s = setup();
  const label = s.view.props.children[0].props as Thumb & {
    onClick: (event: { detail: number }) => void;
  };
  label.onPointerDown(s.event());
  label.onPointerUp(s.event(44));
  label.onClick({ detail: 1 });
  expect(s.confirm).not.toHaveBeenCalled();
  label.onClick({ detail: 0 });
  expect(s.confirm).toHaveBeenCalledExactlyOnceWith('button');
});

it('ignores a child losing implicit capture and a second finger during a slide', () => {
  const s = setup();
  const pointer = s.event();
  const control = s.control as Thumb & {
    onLostPointerCapture: (e: unknown) => void;
  };
  control.onPointerDown(pointer);
  control.onLostPointerCapture({ ...pointer, target: {} });
  control.onLostPointerCapture({
    ...pointer,
    pointerId: 2,
    target: pointer.currentTarget,
  });
  control.onPointerUp(s.event(270));
  expect(s.confirm).toHaveBeenCalledExactlyOnceWith('slider');
});
it('resets on a lost grip and accepts the next slide', () => {
  const s = setup();
  const pointer = s.event();
  const control = s.control as Thumb & {
    onLostPointerCapture: (e: unknown) => void;
  };
  control.onPointerDown(pointer);
  control.onLostPointerCapture({ ...pointer, target: pointer.currentTarget });
  control.onPointerUp(s.event(270));
  expect(s.confirm).not.toHaveBeenCalled();
  control.onPointerDown(s.event(10, 10, 3));
  control.onPointerUp(s.event(275, 10, 3));
  expect(s.confirm).toHaveBeenCalledExactlyOnceWith('slider');
});

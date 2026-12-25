/* oxlint-disable typescript/no-explicit-any -- test-only traversal of React elements */
import { beforeEach, expect, it, vi } from 'vitest';
import type { Appearance, QardData } from '@/types/database';
const h = vi.hoisted(() => ({
  states: [] as any[],
  refs: [] as any[],
  i: 0,
  r: 0,
  single: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useState: (initial: any) => {
    const i = h.i++;
    if (!(i in h.states)) h.states[i] = initial;
    return [
      h.states[i],
      (v: any) => {
        h.states[i] = typeof v === 'function' ? v(h.states[i]) : v;
      },
    ];
  },
  useRef: (v: any) => (h.refs[h.r++] ??= { current: v }),
  useMemo: (fn: () => any) => fn(),
  useEffect: () => {},
  useId: () => 'style',
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: h.refresh }),
}));
vi.mock('motion/react', async (original) => ({
  ...(await original<typeof import('motion/react')>()),
  useReducedMotion: () => false,
}));
vi.mock('@/components/qard/useCompactViewport', () => ({
  useCompactViewport: () => true,
}));
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from: () => ({
      update: (payload: any) => {
        const chain = {
          eq: () => chain,
          select: () => chain,
          single: () => h.single(payload),
        };
        return chain;
      },
    }),
  }),
}));
import { AppearanceEditor } from './AppearanceEditor';
const appearance = {
  id: 'look',
  profile_id: 'p',
  theme: 'qard-light',
  ornament: 'none',
  background_type: 'color',
  background_value: '#eeeeee',
  accent_color: '#303638',
  text_color: '#252728',
  card_opacity: 1,
  card_blur: 0,
  card_radius: 30,
  button_style: 'solid',
  avatar_shape: 'circle',
  font_family: 'inter',
  animation_style: 'none',
  animation_enabled: false,
  show_banner: true,
} as Appearance;
const data = {
  profile: { id: 'p' },
  appearance,
  links: [],
} as unknown as QardData;
const nodes = (v: any): any[] =>
  Array.isArray(v)
    ? v.flatMap(nodes)
    : v?.props
      ? [v, ...nodes(v.props.children)]
      : [];
function render() {
  h.i = 0;
  h.r = 0;
  return nodes(AppearanceEditor({ data }));
}
const tick = async () => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};
beforeEach(() => {
  h.states = [];
  h.refs = [];
  vi.clearAllMocks();
  h.single.mockImplementation(async (payload) => ({
    data: { ...appearance, ...payload },
    error: null,
  }));
});
it('waits for the card to finish returning to its front before applying or saving the style', async () => {
  let finish!: () => void;
  const ready = new Promise<void>((resolve) => {
    finish = resolve;
  });
  let tree = render();
  tree.find((n) => n.props.controllerRef)!.props.controllerRef.current = {
    showFront: () => ready,
  };
  tree
    .find((n) => n.props.role === 'tab' && n.props.id === 'style-theme')!
    .props.onClick();
  tree = render();
  tree
    .find(
      (n) =>
        n.props.className === 'qstyle-choice' &&
        n.props['aria-pressed'] === false,
    )!
    .props.onClick();
  await tick();
  expect(
    render().find((n) => n.props.controllerRef)!.props.data.appearance.theme,
  ).toBe('qard-light');
  expect(h.single).not.toHaveBeenCalled();
  finish();
  await tick();
  expect(
    render().find((n) => n.props.controllerRef)!.props.data.appearance.theme,
  ).toBe('qard-dark');
  expect(h.single).toHaveBeenCalledTimes(1);
});
it('keeps only the latest rapid choice while the return animation is in progress', async () => {
  let finish!: () => void;
  const ready = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const tree = render();
  tree.find((n) => n.props.controllerRef)!.props.controllerRef.current = {
    showFront: () => ready,
  };
  const choices = tree.filter((n) => n.props.className === 'qstyle-choice');
  choices[1].props.onClick();
  render()
    .filter((n) => n.props.className === 'qstyle-choice')[2]
    .props.onClick();
  finish();
  await tick();
  expect(h.single).toHaveBeenCalledTimes(1);
  expect(
    render().find((n) => n.props.controllerRef)!.props.data.appearance.ornament,
  ).toBe(h.single.mock.calls[0][0].ornament);
  expect(h.single.mock.calls[0][0].ornament).toBe('aster');
});

it('preserves pending choices when an earlier network response arrives during a return', async () => {
  let finishSave!: (value: unknown) => void;
  h.single.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finishSave = resolve;
      }),
  );
  const tree = render();
  const controller = tree.find((n) => n.props.controllerRef)!.props
    .controllerRef;
  controller.current = { showFront: () => Promise.resolve() };
  tree.filter((n) => n.props.className === 'qstyle-choice')[1].props.onClick();
  await tick();
  expect(h.single).toHaveBeenCalledTimes(1);
  let finishTurn!: () => void;
  const returning = new Promise<void>((resolve) => {
    finishTurn = resolve;
  });
  controller.current = { showFront: () => returning };
  render()
    .find((n) => n.props.id === 'style-theme')!
    .props.onClick();
  render()
    .find(
      (n) =>
        n.props.className === 'qstyle-choice' &&
        n.props['aria-pressed'] === false,
    )!
    .props.onClick();
  finishSave({ data: { ...appearance, ornament: 'flame' }, error: null });
  await tick();
  render()
    .find((n) => n.props.id === 'style-motif')!
    .props.onClick();
  render()
    .filter((n) => n.props.className === 'qstyle-choice')[2]
    .props.onClick();
  finishTurn();
  await tick();
  expect(h.single).toHaveBeenCalledTimes(2);
  expect(h.single.mock.calls[1][0]).toMatchObject({
    theme: 'qard-dark',
    ornament: 'aster',
  });
});

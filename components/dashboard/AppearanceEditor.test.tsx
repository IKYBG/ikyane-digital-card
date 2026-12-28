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
    if (!(i in h.states))
      h.states[i] = typeof initial === 'function' ? initial() : initial;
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
    : v?.props && v.props.open !== false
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
let testId = 0;
beforeEach(() => {
  data.profile.id = `profile-${testId++}`;
  h.states = [];
  h.refs = [];
  vi.clearAllMocks();
  h.single.mockImplementation(async (payload) => ({
    data: { ...appearance, ...payload },
    error: null,
  }));
});
const chooseMotif = (index: number) =>
  render()
    .filter((n) => n.props.className === 'qstyle-choice')
    [index].props.onClick();
const apply = () =>
  render()
    .find(
      (n) => n.type === 'button' && n.props.children === 'Appliquer ce style',
    )!
    .props.onClick();
const cancel = () =>
  render()
    .find((n) => n.type === 'button' && n.props.children === 'Annuler l’essai')!
    .props.onClick();
it('previews rapid choices without publishing and saves only the applied choice', async () => {
  await chooseMotif(1);
  await chooseMotif(2);
  expect(h.single).not.toHaveBeenCalled();
  expect(
    render().find((n) => n.props.controllerRef)!.props.data.appearance.ornament,
  ).toBe('aster');
  apply();
  await tick();
  expect(h.single).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ ornament: 'aster' }),
  );
  expect(render().some((n) => n.props.children === 'Appliquer ce style')).toBe(
    false,
  );
});
it('cancel restores the saved appearance without a request', async () => {
  await chooseMotif(1);
  cancel();
  expect(
    render().find((n) => n.props.controllerRef)!.props.data.appearance.ornament,
  ).toBe('none');
  expect(h.single).not.toHaveBeenCalled();
});
it('keeps a failed draft across remount and retries explicitly', async () => {
  h.single.mockResolvedValueOnce({ data: null, error: { message: 'offline' } });
  await chooseMotif(1);
  apply();
  await tick();
  expect(render().some((n) => n.props.children === 'Réessayer')).toBe(true);
  h.states = [];
  h.refs = [];
  expect(
    render().find((n) => n.props.controllerRef)!.props.data.appearance.ornament,
  ).toBe('flame');
  apply();
  await tick();
  expect(h.single).toHaveBeenCalledTimes(2);
});
it('does not let a new choice race a pending publication', async () => {
  let finish!: (value: unknown) => void;
  h.single.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  await chooseMotif(1);
  apply();
  await tick();
  await chooseMotif(2);
  expect(
    render().find((n) => n.props.controllerRef)!.props.data.appearance.ornament,
  ).toBe('flame');
  finish({ data: { ...appearance, ornament: 'flame' }, error: null });
  await tick();
  expect(h.single).toHaveBeenCalledTimes(1);
});

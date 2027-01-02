/* oxlint-disable typescript/no-explicit-any -- test-only traversal of React elements */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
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
  useCallback: (fn: unknown) => fn,
  useMemo: (fn: () => any) => fn(),
  useEffect: () => {},
  useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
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
  vi.useFakeTimers();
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
afterEach(() => vi.useRealTimers());
const current = () =>
  render().find((n) => n.props.controllerRef)!.props.data.appearance.ornament;
const button = (label: string) =>
  render().find((n) => n.type === 'button' && n.props.children === label);
const save = () => vi.advanceTimersByTimeAsync(240);
it('shows rapid choices instantly and only writes the latest style', async () => {
  await chooseMotif(1);
  await chooseMotif(2);
  expect(current()).toBe('aster');
  expect(button('Appliquer ce style')).toBeUndefined();
  expect(h.single).not.toHaveBeenCalled();
  await save();
  expect(h.single).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ ornament: 'aster' }),
  );
  expect(h.single.mock.calls[0][0]).not.toHaveProperty('show_banner');
  expect(h.refresh).toHaveBeenCalledOnce();
});
it('keeps a failed draft across remount and retries explicitly', async () => {
  h.single.mockResolvedValueOnce({ data: null, error: { message: 'offline' } });
  await chooseMotif(1);
  await save();
  h.states = [];
  h.refs = [];
  expect(current()).toBe('flame');
  await button('Réessayer').props.onClick();
  expect(h.single).toHaveBeenCalledTimes(2);
  expect(button('Réessayer')).toBeUndefined();
});
it('can discard a failed request without writing to the server again', async () => {
  h.single.mockRejectedValueOnce(new Error('offline'));
  await chooseMotif(1);
  await save();
  button('Annuler le changement').props.onClick();
  expect(current()).toBe('none');
  expect(h.single).toHaveBeenCalledOnce();
});
it('queues the last choice while a save is in flight, even across a remount', async () => {
  const delayed = Promise.withResolvers<unknown>();
  h.single.mockReturnValueOnce(delayed.promise);
  await chooseMotif(1);
  await save();
  h.states = [];
  h.refs = [];
  await chooseMotif(2);
  await save();
  expect(current()).toBe('aster');
  expect(h.single).toHaveBeenCalledOnce();
  delayed.resolve({ data: { ...appearance, ornament: 'flame' }, error: null });
  await tick();
  expect(current()).toBe('aster');
  expect(h.single).toHaveBeenLastCalledWith(
    expect.objectContaining({ ornament: 'aster' }),
  );
  expect(h.refresh).toHaveBeenCalledOnce();
});

it('combines a dark theme with the pending motif, without a second confirmation', async () => {
  await chooseMotif(1);
  render()
    .filter((n) => n.props.role === 'tab')[1]
    .props.onClick();
  render()
    .filter((n) => n.props.className === 'qstyle-choice')[1]
    .props.onClick();
  await save();
  expect(h.single).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ ornament: 'flame', theme: 'qard-dark' }),
  );
});

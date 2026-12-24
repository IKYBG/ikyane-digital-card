/* oxlint-disable typescript/no-explicit-any -- heterogeneous React element props in the test-only tree walker */
import { beforeEach, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';
import type { Profile, Appearance, SocialLink } from '@/types/database';
const h = vi.hoisted(() => ({
  states: [] as unknown[],
  refs: [] as { current: unknown }[],
  i: 0,
  r: 0,
  insert: vi.fn(),
  single: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useState: (initial: unknown) => {
    const i = h.i++;
    if (!(i in h.states)) h.states[i] = initial;
    return [
      h.states[i],
      (v: unknown) => {
        h.states[i] = typeof v === 'function' ? v(h.states[i]) : v;
      },
    ];
  },
  useRef: (v: unknown) => (h.refs[h.r++] ??= { current: v }),
  useEffect: () => {},
  useId: () => 'test',
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: h.refresh }),
}));
vi.mock('@/components/qard/useFeedback', () => ({
  useFeedback: () => [null, () => {}],
}));
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({ from: () => ({ insert: h.insert }) }),
}));
import { LinksManager } from './LinksManager';
type N = ReactElement<Record<string, any>>;
const nodes = (v: any): N[] =>
  Array.isArray(v)
    ? v.flatMap(nodes)
    : v?.props
      ? [v, ...nodes(v.props.children), ...nodes(v.props.feedback)]
      : [];
const originalLink = {
  id: 'one',
  platform: 'instagram',
  url: 'https://instagram.com/camille',
  username: 'camille',
  enabled: true,
} as SocialLink;
function render() {
  h.i = 0;
  h.r = 0;
  return LinksManager({
    profile: { id: 'profile' } as Profile,
    appearance: {} as Appearance,
    initialLinks: [originalLink],
  });
}
function choose(platform: string) {
  nodes(render())
    .find((n) => n.props.onChoose)!
    .props.onChoose(platform);
}
function value(v: string) {
  nodes(render())
    .find((n) => n.type === 'input' && n.props.required)!
    .props.onChange({ target: { value: v } });
}
function submit() {
  nodes(render())
    .find((n) => n.type === 'form')!
    .props.onSubmit({ preventDefault() {} });
}
const settle = async () => {
  await Promise.resolve();
  await Promise.resolve();
};
beforeEach(() => {
  vi.clearAllMocks();
  h.states = [];
  h.refs = [];
  h.insert.mockReturnValue({ select: () => ({ single: h.single }) });
  h.single.mockResolvedValue({
    data: {
      ...originalLink,
      id: 'two',
      url: 'https://instagram.com/camille.pro',
      username: 'camille.pro',
    },
    error: null,
  });
});
it('blocks an existing account while preserving input and permitting another account', async () => {
  choose('instagram');
  value('@camille');
  submit();
  await settle();
  expect(h.insert).not.toHaveBeenCalled();
  expect(
    nodes(render()).find((n) => n.props.role === 'alert')?.props.children,
  ).toContain('déjà ajouté');
  value('@camille.pro');
  submit();
  await settle();
  expect(h.insert).toHaveBeenCalledTimes(1);
  const sheet = nodes(render()).find((n) => n.props.linkId === 'two');
  expect(sheet?.props.data.links).toHaveLength(2);
});
it('does not open a success preview on error and keeps the draft', async () => {
  h.single.mockRejectedValue(new Error('offline'));
  choose('instagram');
  value('@camille.pro');
  submit();
  await settle();
  expect(nodes(render()).some((n) => n.props.linkId)).toBe(false);
  expect(
    nodes(render()).find((n) => n.type === 'input' && n.props.required)?.props
      .value,
  ).toBe('@camille.pro');
  expect(
    nodes(render()).find((n) => n.props.role === 'alert')?.props.children,
  ).toContain('saisie est conservée');
});
it('prevents a rapid double submission before React renders', async () => {
  choose('instagram');
  value('@camille.pro');
  submit();
  submit();
  await settle();
  expect(h.insert).toHaveBeenCalledTimes(1);
});

it('confirms success in the saved contact and leaves the catalog ready', async () => {
  choose('instagram');
  value('@camille.pro');
  submit();
  await settle();
  const form = nodes(render()).find((n) => n.type === 'form')!;
  const row = nodes(render()).find((n) => n.props.link?.id === 'two')!;
  const feedback = row.props.feedback;
  expect(feedback).toBeDefined();
  expect(nodes(form).some((n) => n.type === 'input')).toBe(false);
  feedback!.props.onContinue();
  expect(nodes(render()).some((n) => n.props.linkId)).toBe(false);
  expect(
    nodes(render()).find((n) => n.props.onChoose)?.props.addedPlatforms,
  ).toEqual(['instagram', 'instagram']);
});

it('keeps delete confirmation in the contact row and allows cancellation', async () => {
  const row = () => nodes(render()).find((n) => n.props.link?.id === 'one')!;
  row().props.onDelete('one');
  await settle();
  expect(row().props.confirmingDelete).toBe(true);
  row().props.onCancelDelete();
  expect(row().props.confirmingDelete).toBe(false);
  expect(row().props.link.id).toBe('one');
  expect(h.refresh).not.toHaveBeenCalled();
});

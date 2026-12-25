/* oxlint-disable typescript/no-explicit-any -- heterogeneous React element props in the test-only tree walker */
import { beforeEach, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';
import type { Profile, Appearance, SocialLink } from '@/types/database';
import { editorPlatforms } from '@/lib/qard/link-editor';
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
    if (!(i in h.states))
      h.states[i] = typeof initial === 'function' ? initial() : initial;
    return [
      h.states[i],
      (v: unknown) => {
        h.states[i] = typeof v === 'function' ? v(h.states[i]) : v;
      },
    ];
  },
  useRef: (v: unknown) => (h.refs[h.r++] ??= { current: v }),
  useEffect: () => {},
  useLayoutEffect: () => {},
  useId: () => 'test',
}));
vi.mock('motion/react', async (original) => ({
  ...(await original<typeof import('motion/react')>()),
  useReducedMotion: () => false,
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
function render(
  initialLinks = [originalLink],
  profile = { id: 'profile' } as Profile,
) {
  h.i = 0;
  h.r = 0;
  return LinksManager({
    profile,
    appearance: {} as Appearance,
    initialLinks,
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

it('closes the editor after success, marks the new row and keeps a dismissible confirmation', async () => {
  choose('instagram');
  value('@camille.pro');
  submit();
  await settle();
  const row = nodes(render()).find((n) => n.props.link?.id === 'two')!;
  expect(row.props.isNew).toBe(true);
  expect(nodes(render()).some((n) => n.type === 'form')).toBe(false);
  const feedback = nodes(render()).find((n) => n.props.linkId === 'two')!;
  expect(feedback.props.data.links).toHaveLength(2);
  feedback.props.onDismiss();
  expect(nodes(render()).some((n) => n.props.linkId)).toBe(false);
  expect(
    nodes(render()).find((n) => n.props.link?.id === 'two')!.props.isNew,
  ).toBe(true);
});

it('preloads an existing contact and clears a previous duplicate warning', async () => {
  choose('instagram');
  value('@camille');
  submit();
  await settle();
  expect(nodes(render()).some((n) => n.props.role === 'alert')).toBe(true);
  const row = nodes(render()).find((n) => n.props.link?.id === 'one')!;
  row.props.onEdit(originalLink);
  expect(nodes(render()).some((n) => n.props.role === 'alert')).toBe(false);
  expect(
    nodes(render()).find((n) => n.type === 'input' && n.props.required)!.props
      .value,
  ).toBe('camille');
  expect(
    nodes(render()).find(
      (n) => n.type === 'button' && n.props.type === 'submit',
    )!.props.children,
  ).toContain('Enregistrer le lien');
});

it('keeps the editor open while a save is pending and closes it only after success', async () => {
  let finish!: (value: unknown) => void;
  h.single.mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  choose('instagram');
  value('@camille.pro');
  submit();
  const sheet = nodes(render()).find(
    (n) => n.props.title === 'Ajouter Instagram',
  )!;
  expect(sheet.props.busy).toBe(true);
  sheet.props.onClose();
  expect(nodes(render()).some((n) => n.type === 'form')).toBe(true);
  finish({ data: { ...originalLink, id: 'two' }, error: null });
  await settle();
  expect(nodes(render()).some((n) => n.type === 'form')).toBe(false);
});

it('keeps delete confirmation in the contact row and allows cancellation', async () => {
  const row = () => nodes(render()).find((n) => n.props.link?.id === 'one')!;
  row().props.onExpand();
  row().props.onDelete('one');
  await settle();
  expect(row().props.confirmingDelete).toBe(true);
  row().props.onCancelDelete();
  expect(row().props.confirmingDelete).toBe(false);
  expect(row().props.link.id).toBe('one');
  expect(h.refresh).not.toHaveBeenCalled();
});

it('reveals every platform inline and keeps the catalogue toggle distinct from add actions', () => {
  const platforms = () =>
    nodes(render()).filter((n) => n.props.platform && n.props.onChoose);
  const toggle = () =>
    nodes(render()).find((n) =>
      n.props.className?.includes('links-platform-toggle'),
    )!;
  expect(platforms().map((n) => n.props.platform)).toEqual([
    'email',
    'youtube',
    'whatsapp',
  ]);
  expect(toggle().props['aria-expanded']).toBe(false);
  toggle().props.onClick();
  expect(toggle().props['aria-expanded']).toBe(true);
  expect(platforms()).toHaveLength(18);
  expect(new Set(platforms().map((n) => n.props.platform)).size).toBe(18);
  expect(
    platforms().find((n) => n.props.platform === 'instagram')!.props.added,
  ).toBe(true);
  expect(platforms().some((n) => n.props.platform === 'website')).toBe(true);
  expect(nodes(render()).some((n) => n.props.title === 'Ajouter un lien')).toBe(
    false,
  );
  platforms()
    .find((n) => n.props.platform === 'website')!
    .props.onChoose('website');
  expect(
    nodes(render()).some((n) => n.props.title === 'Ajouter Site web'),
  ).toBe(true);
  toggle().props.onClick();
  expect(platforms()).toHaveLength(3);
});

it('filters expanded platforms without repeating tiles or losing the inline state', () => {
  nodes(render())
    .find((n) => n.props.className?.includes('links-platform-toggle'))!
    .props.onClick();
  const search = nodes(render()).find(
    (n) => n.type === 'input' && n.props.type === 'search',
  )!;
  search.props.onChange({ target: { value: 'youtube' } });
  const tiles = nodes(render()).filter(
    (n) => n.props.platform && n.props.onChoose,
  );
  expect(tiles.map((n) => n.props.platform)).toEqual(['youtube']);
  search.props.onChange({ target: { value: '' } });
  expect(
    nodes(render()).filter((n) => n.props.platform && n.props.onChoose),
  ).toHaveLength(18);
});

it('keeps Site web available through Tout voir when it is the only unused platform', () => {
  const links = editorPlatforms
    .filter((platform) => platform !== 'website')
    .map((platform, i) => ({
      ...originalLink,
      id: String(i),
      platform,
    }));
  const tree = nodes(render(links));
  expect(tree.some((n) => n.props.className === 'links-no-result')).toBe(false);
  const toggle = tree.find((n) =>
    n.props.className?.includes('links-platform-toggle'),
  )!;
  toggle.props.onClick();
  expect(
    nodes(render(links)).some(
      (n) => n.props.platform === 'website' && n.props.onChoose,
    ),
  ).toBe(true);
});

it('retains a per-platform draft when the editor closes and opens again', () => {
  choose('youtube');
  value('@camille-film');
  nodes(render())
    .find((n) => n.props.title === 'Ajouter YouTube')!
    .props.onClose();
  choose('email');
  value('camille@example.com');
  nodes(render())
    .find((n) => n.props.title === 'Ajouter Email')!
    .props.onClose();
  choose('youtube');
  expect(
    nodes(render()).find((n) => n.type === 'input' && n.props.required)!.props
      .value,
  ).toBe('@camille-film');
});
it('does not save a phone made of letters or claim it was added', async () => {
  choose('phone');
  value('abc');
  submit();
  await settle();
  expect(h.insert).not.toHaveBeenCalled();
  expect(nodes(render()).some((n) => n.props.linkId)).toBe(false);
  expect(
    nodes(render()).find((n) => n.props.role === 'alert')?.props.children,
  ).toContain('numéro');
});
it('stores the chosen country code in a WhatsApp destination', async () => {
  choose('whatsapp');
  value('06 12 34 56 78');
  submit();
  await settle();
  expect(h.insert.mock.calls[0][0].url).toBe('https://wa.me/33612345678');
});

it('keeps an inherited email when adding a second email account', async () => {
  const oldEmail = {
    ...originalLink,
    id: 'old-email',
    platform: 'email',
    url: 'mailto:old@example.com',
    username: 'old@example.com',
  };
  const newEmail = {
    ...oldEmail,
    id: 'new-email',
    url: 'mailto:new@example.com',
    username: 'new@example.com',
  };
  h.single
    .mockResolvedValueOnce({ data: oldEmail, error: null })
    .mockResolvedValueOnce({ data: newEmail, error: null });
  render([], { id: 'profile', email_public: 'old@example.com' } as Profile);
  choose('email');
  value('new@example.com');
  submit();
  for (let i = 0; i < 10; i++) await Promise.resolve();
  expect(h.insert).toHaveBeenCalledTimes(2);
  expect(h.insert.mock.calls[0][0].url).toBe('mailto:old@example.com');
  expect(h.insert.mock.calls[1][0].url).toBe('mailto:new@example.com');
  const receipt = nodes(render()).find((n) => n.props.linkId === 'new-email');
  expect(receipt?.props.data.links.map((link: SocialLink) => link.id)).toEqual([
    'old-email',
    'new-email',
  ]);
});

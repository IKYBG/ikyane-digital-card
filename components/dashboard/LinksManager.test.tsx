/* oxlint-disable typescript/no-explicit-any -- heterogeneous React element props in the test-only tree walker */
import { beforeEach, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';
import type { Profile, SocialLink } from '@/types/database';
const h = vi.hoisted(() => ({
  states: [] as unknown[],
  refs: [] as { current: unknown }[],
  i: 0,
  r: 0,
  insert: vi.fn(),
  haptic: vi.fn(),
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
vi.mock('@/lib/qard/haptics', () => ({ haptic: h.haptic }));
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from: () => ({
      insert: h.insert,
      delete: () => ({ eq: () => ({ select: () => ({ single: h.single }) }) }),
      update: () => ({
        eq: () => ({ select: () => ({ single: h.single }) }),
      }),
    }),
  }),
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
it('signals only a changed drop, once even while saving', async () => {
  const tree = render([originalLink, { ...originalLink, id: 'two' }]);
  const drop = nodes(tree).find((n) => n.props.onDragEnd)!.props.onDragEnd;
  const active = { id: 'one' };
  await drop({ active, over: null });
  await drop({ active, over: active });
  expect(h.haptic).not.toHaveBeenCalled();
  const event = { active, over: { id: 'two' } };
  await Promise.all([drop(event), drop(event)]);
  expect(h.haptic).toHaveBeenCalledExactlyOnceWith('light');
  expect(h.refresh).toHaveBeenCalledOnce();
});
it('reveals every destination on direct pickup without opening Organiser or saving prematurely', async () => {
  const initial = Array.from({ length: 6 }, (_, position) => ({
    ...originalLink,
    id: String(position),
    position,
  }));
  const rows = () => nodes(render(initial)).filter((n) => n.props.link);
  const context = () =>
    nodes(render(initial)).find((n) => n.props.onDragEnd)!.props;
  expect(rows()).toHaveLength(4);
  expect(rows().every((n) => n.props.sortable && !n.props.organizing)).toBe(
    true,
  );
  context().onDragStart();
  expect(rows()).toHaveLength(6);
  expect(rows().some((n) => n.props.organizing)).toBe(false);
  expect(h.single).not.toHaveBeenCalled();
  await context().onDragEnd({ active: { id: '0' }, over: { id: '5' } });
  expect(rows().map((n) => n.props.link.id)).toEqual([
    '1',
    '2',
    '3',
    '4',
    '5',
    '0',
  ]);
  expect(h.haptic.mock.calls).toEqual([['soft'], ['light']]);
});
it('keeps the latest distinct drop while an earlier save is in flight', async () => {
  const initial = ['one', 'two', 'three', 'four'].map((id, position) => ({
    ...originalLink,
    id,
    position,
  }));
  const drop = (active: string, over: string) =>
    nodes(render(initial))
      .find((n) => n.props.onDragEnd)!
      .props.onDragEnd({ active: { id: active }, over: { id: over } });
  const first = drop('one', 'two');
  const second = drop('four', 'three');
  expect(h.single).toHaveBeenCalledTimes(2);
  await Promise.all([first, second]);
  expect(h.haptic).toHaveBeenCalledTimes(2);
  expect(h.single).toHaveBeenCalledTimes(4);
  expect(h.refresh).toHaveBeenCalledOnce();
  expect(
    nodes(render())
      .filter((n) => n.props.link)
      .map((n) => n.props.link.id),
  ).toEqual(['two', 'one', 'four', 'three']);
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
  expect(nodes(render()).filter((n) => n.props.link)).toHaveLength(2);
});
it('does not confirm on error and keeps the draft', async () => {
  h.single.mockRejectedValue(new Error('offline'));
  choose('instagram');
  value('@camille.pro');
  submit();
  await settle();
  expect(nodes(render()).some((n) => n.props.confirmation)).toBe(false);
  expect(h.haptic).not.toHaveBeenCalledWith('success');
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

it('confirms only the new row and keeps it first when the next gesture clears feedback', async () => {
  choose('instagram');
  value('@camille.pro');
  submit();
  await settle();
  const row = nodes(render()).find((n) => n.props.link?.id === 'two')!;
  expect(row.props.confirmation).toBe('added');
  expect(nodes(render()).filter((n) => n.props.confirmation)).toHaveLength(1);
  expect(h.haptic).toHaveBeenCalledWith('success');
  expect(nodes(render()).some((n) => n.type === 'form')).toBe(false);
  nodes(render())
    .find((n) => n.props.onDragStart)!
    .props.onDragStart();
  expect(nodes(render()).some((n) => n.props.confirmation)).toBe(false);
  expect(nodes(render()).find((n) => n.props.link)?.props.link.id).toBe('two');
});

it('confirms an edit in place without announcing a new link', async () => {
  h.single.mockResolvedValueOnce({
    data: { ...originalLink, username: 'camille.pro' },
    error: null,
  });
  nodes(render())
    .find((n) => n.props.link)!
    .props.onEdit(originalLink);
  value('@camille.pro');
  submit();
  await settle();
  const rows = nodes(render()).filter((n) => n.props.link);
  expect(rows).toHaveLength(1);
  expect(rows[0].props.confirmation).toBe('edited');
  expect(h.insert).not.toHaveBeenCalled();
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

const contactRow = () =>
  nodes(render()).find((n) => n.props.link?.id === 'one');
const removal = () =>
  nodes(render()).find((n) => n.props.identity === 'Instagram');
it('closes the menu and allows cancelling removal without any write', () => {
  contactRow()!.props.onExpand(true);
  contactRow()!.props.onDelete('one');
  expect(contactRow()!.props.expanded).toBe(false);
  removal()!.props.cancel();
  expect(removal()).toBeUndefined();
  expect(contactRow()).toBeDefined();
  expect(h.single).not.toHaveBeenCalled();
});
it('keeps the contact on failure and removes it once on retry', async () => {
  h.single
    .mockResolvedValueOnce({ error: true })
    .mockResolvedValueOnce({ error: null });
  contactRow()!.props.onDelete('one');
  removal()!.props.confirm();
  removal()!.props.confirm();
  await settle();
  expect(removal()!.props.error).toContain('impossible');
  expect(contactRow()).toBeDefined();
  expect(h.single).toHaveBeenCalledTimes(1);
  removal()!.props.confirm();
  await settle();
  expect(removal()).toBeUndefined();
  expect(contactRow()).toBeUndefined();
  expect(h.refresh).toHaveBeenCalledOnce();
});
it('confirms visibility only on the saved row', async () => {
  h.single.mockResolvedValueOnce({
    data: { ...originalLink, enabled: false },
    error: null,
  });
  await contactRow()!.props.onToggle(originalLink);
  expect(contactRow()!.props.confirmation).toBe('hidden');
  h.single.mockResolvedValueOnce({ error: true });
  await contactRow()!.props.onToggle(contactRow()!.props.link);
  expect(contactRow()!.props.link.enabled).toBe(false);
  expect(contactRow()!.props.confirmation).toBeUndefined();
});

it('opens one shared catalogue from Tout voir while keeping quick suggestions', () => {
  const tree = nodes(render());
  const toggle = tree.find((n) =>
    n.props.className?.includes('links-platform-toggle'),
  )!;
  expect(toggle.props['aria-haspopup']).toBe('dialog');
  toggle.props.onClick();
  const opened = nodes(render());
  expect(opened.some((n) => n.props.title === 'Ajouter un lien')).toBe(true);
  expect(opened.some((n) => n.props.query === '' && n.props.onChoose)).toBe(
    true,
  );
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
  expect(nodes(render()).some((n) => n.props.confirmation)).toBe(false);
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
  const rows = nodes(render()).filter((n) => n.props.link);
  expect(rows.map((n) => n.props.link.id)).toEqual(['new-email', 'old-email']);
  expect(rows[0].props.confirmation).toBe('added');
});

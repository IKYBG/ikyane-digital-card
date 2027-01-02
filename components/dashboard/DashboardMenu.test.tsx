/* oxlint-disable typescript/no-explicit-any -- test-only React tree walker */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';
import type { QardData } from '@/types/database';
const h = vi.hoisted(() => ({
  states: [] as unknown[],
  refs: [] as { current: unknown }[],
  i: 0,
  r: 0,
  copy: vi.fn(),
  haptic: vi.fn(),
  fetch: vi.fn(),
  replace: vi.fn(),
}));
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useState: (initial: unknown) => {
    const i = h.i++;
    if (!(i in h.states)) h.states[i] = initial;
    return [
      h.states[i],
      (value: unknown) => {
        h.states[i] = value;
      },
    ];
  },
  useEffect: () => {},
  useCallback: (fn: unknown) => fn,
  useRef: (initial: unknown) => (h.refs[h.r++] ??= { current: initial }),
}));
import { DashboardMenu } from './DashboardMenu';
type N = ReactElement<Record<string, any>>;
const nodes = (value: any): N[] =>
  Array.isArray(value)
    ? value.flatMap(nodes)
    : value?.props
      ? [value, ...nodes(value.props.children)]
      : [];
function render() {
  h.i = 0;
  h.r = 0;
  return DashboardMenu({
    data: {
      profile: { display_name: 'Camille', slug: 'camille', published: true },
      appearance: {},
      links: [],
    } as unknown as QardData,
  });
}
const choice = (text: string) =>
  nodes(render()).find(
    (n) =>
      n.type === 'button' &&
      (n.props.children?.props?.message ||
        n.props.children?.props?.children ||
        n.props.children) === text &&
      n.props.className !== 'account-logout',
  );
const action = (className: string) =>
  nodes(render()).find((n) => n.props.className === className)!;
const copy = () => {
  const button = nodes(render()).find(
    (n) => n.type === 'button' && !n.props.className,
  )!;
  // The tree walker has no DOM to attach the button ref.
  button.props.ref.current = button;
  button.props.onClick();
  return button.props.ref;
};
beforeEach(() => {
  vi.clearAllMocks();
  h.states = [];
  h.refs = [];
  vi.stubGlobal('navigator', { clipboard: { writeText: h.copy } });
  vi.stubGlobal('window', {
    location: { replace: h.replace },
    qardHaptics: h.haptic,
  });
  vi.stubGlobal('fetch', h.fetch);
  h.copy.mockResolvedValue(undefined);
});
afterEach(() => vi.unstubAllGlobals());
const settle = async () => {
  await Promise.resolve();
  await Promise.resolve();
};
it('copies the public URL and keeps an accessible success confirmation', async () => {
  copy();
  copy();
  expect(h.haptic).not.toHaveBeenCalled();
  await settle();
  expect(h.copy).toHaveBeenCalledOnce();
  expect(h.haptic).toHaveBeenCalledExactlyOnceWith('light');
  expect(h.copy).toHaveBeenCalledWith(expect.stringMatching(/\/u\/camille$/));
  expect(
    nodes(render()).find((n) => n.props['aria-live'] === 'polite')!.props
      .children,
  ).toBe('Lien copié');
});
it('stays quiet if the menu closed before the clipboard responded', async () => {
  const ref = copy();
  ref.current = null;
  await settle();
  expect(h.haptic).not.toHaveBeenCalled();
});
it('announces a clipboard failure without claiming success', async () => {
  h.copy.mockRejectedValue(new Error('denied'));
  copy();
  await settle();
  expect(h.haptic).not.toHaveBeenCalled();
  expect(
    nodes(render()).find((n) => n.props.role === 'alert')!.props.children,
  ).toContain('Sélectionnez votre lien');
  expect(
    nodes(render()).find((n) => n.props['aria-live'] === 'polite')!.props
      .children,
  ).toBe('Copier le lien');
});
it('deduplicates logout and navigates only after a successful response', async () => {
  action('account-logout').props.onClick();
  expect(h.fetch).not.toHaveBeenCalled();
  let finish!: (value: unknown) => void;
  h.fetch.mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  const confirm = choice('Se déconnecter')!;
  confirm.props.onClick();
  confirm.props.onClick();
  expect(choice('Déconnexion…')?.props.disabled).toBe(true);
  expect(h.fetch).toHaveBeenCalledTimes(1);
  expect(h.fetch).toHaveBeenCalledWith('/auth/signout', { method: 'POST' });
  expect(h.replace).not.toHaveBeenCalled();
  finish({ ok: true });
  await settle();
  expect(h.replace).toHaveBeenCalledWith('/');
});
it('allows retry after a failed logout', async () => {
  action('account-logout').props.onClick();
  h.fetch.mockResolvedValue({ ok: false });
  choice('Se déconnecter')!.props.onClick();
  await settle();
  expect(h.replace).not.toHaveBeenCalled();
  expect(choice('Se déconnecter')!.props.disabled).toBe(false);
  expect(
    nodes(render()).find((n) => n.props.role === 'alert')!.props.children,
  ).toContain('Déconnexion impossible');
  h.fetch.mockResolvedValue({ ok: true });
  choice('Se déconnecter')!.props.onClick();
  await settle();
  expect(h.replace).toHaveBeenCalledWith('/');
});

it('cancels logout without leaving the account', () => {
  action('account-logout').props.onClick();
  choice('Annuler')!.props.onClick();
  expect(h.fetch).not.toHaveBeenCalled();
  expect(choice('Se déconnecter')).toBeUndefined();
});

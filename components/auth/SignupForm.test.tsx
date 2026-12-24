import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';
const h = vi.hoisted(() => ({
  states: [] as unknown[],
  refs: [] as { current: unknown }[],
  i: 0,
  r: 0,
  signUp: vi.fn(),
  replace: vi.fn(),
  setEmail: vi.fn(),
  fetch: vi.fn(),
  prefetch: vi.fn(),
  effects: [] as Array<() => (() => void) | undefined>,
}));
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useState: (initial: unknown) => {
    const i = h.i++;
    if (!(i in h.states)) h.states[i] = initial;
    return [
      h.states[i],
      (value: unknown) => {
        h.states[i] = typeof value === 'function' ? value(h.states[i]) : value;
      },
    ];
  },
  useRef: (initial: unknown) => {
    const i = h.r++;
    return (h.refs[i] ??= { current: initial });
  },
  useLayoutEffect: () => {},
  useEffect: (fn: () => (() => void) | undefined) => {
    h.effects.push(fn);
  },
  useTransition: () => [false, (fn: () => void) => fn()],
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: h.replace, prefetch: h.prefetch }),
}));
vi.mock('next/link', () => ({ default: 'a' }));
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({ auth: { signUp: h.signUp } }),
}));
vi.mock('@/components/qard/MotionProvider', () => ({
  useAuthArrival: () => null,
}));
vi.mock('./AuthHandoff', () => ({
  useAuthHandoff: () => ({ email: '', setEmail: h.setEmail }),
}));
import { SignupForm } from './SignupForm';
type Node = ReactElement<{
  children?: unknown;
  name?: string;
  role?: string;
  value?: string;
  onChange?: (event: { target: { value: string } }) => void;
  onClick?: () => void;
}>;
function nodes(value: unknown): Node[] {
  if (Array.isArray(value)) return value.flatMap(nodes);
  if (!value || typeof value !== 'object' || !('props' in value)) return [];
  const node = value as Node;
  return [node, ...nodes(node.props.children)];
}
function render() {
  h.i = 0;
  h.r = 0;
  h.effects = [];
  return SignupForm();
}
function field(name: string, value: string) {
  const input = nodes(render()).find(
    (n) => n.type === 'input' && n.props.name === name,
  )!;
  input.props.onChange!({ target: { value } });
}
function submit() {
  return render().props.onSubmit({ preventDefault() {} });
}
async function advance() {
  field('email', 'test@example.com');
  await submit();
  field('password', 'sample-password');
  await submit();
  field('confirmation', 'sample-password');
}
function visibleHeading() {
  return nodes(render()).find((n) => n.type === 'h1')!.props.children;
}
beforeEach(() => {
  vi.useFakeTimers();
  h.prefetch.mockReset();
  h.states = [];
  h.refs = [];
  h.signUp.mockReset();
  h.replace.mockReset();
  h.setEmail.mockReset();
  h.fetch
    .mockReset()
    .mockResolvedValue({ ok: true, json: async () => ({ exists: false }) });
  vi.stubGlobal('fetch', h.fetch);
  vi.stubGlobal('window', { location: { origin: 'https://qard.test' } });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
describe('three-step signup flow', () => {
  it('keeps entered values when going back and never submits the early steps', async () => {
    await advance();
    expect(h.signUp).not.toHaveBeenCalled();
    const back = nodes(render()).find(
      (n) =>
        n.type === 'button' &&
        Array.isArray(n.props.children) &&
        n.props.children.includes(' Retour'),
    );
    expect(back).toBeDefined();
    back!.props.onClick!();
    expect(visibleHeading()).toBe('Votre mot de passe');
    expect(
      nodes(render()).find(
        (n) => n.type === 'input' && n.props.name === 'password',
      )!.props.value,
    ).toBe('sample-password');
  });
  it('rejects mismatched confirmation without calling auth', async () => {
    await advance();
    field('confirmation', 'different');
    await submit();
    expect(h.signUp).not.toHaveBeenCalled();
    expect(
      nodes(render()).find((n) => n.props.role === 'alert')!.props.children,
    ).toContain('ne correspondent pas');
  });
  it.each([true, false])(
    'shows the correct success state (session=%s), without premature navigation',
    async (session) => {
      await advance();
      h.signUp.mockResolvedValue({
        data: { user: { id: 'test' }, session: session ? {} : null },
        error: null,
      });
      await submit();
      expect(visibleHeading()).toBe(
        session ? 'Votre compte est créé' : 'Confirmez votre e-mail',
      );
      expect(h.replace).not.toHaveBeenCalled();
      expect(h.signUp).toHaveBeenCalledOnce();
      // Passwords are removed from component state once the response is accepted.
      expect(JSON.stringify(h.states)).not.toContain('sample-password');
    },
  );
  it('prevents duplicate submissions while awaiting auth and allows retry after error', async () => {
    await advance();
    let finish!: (value: unknown) => void;
    h.signUp.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const pending = submit();
    await submit();
    expect(h.signUp).toHaveBeenCalledOnce();
    finish({ data: {}, error: new Error('rate limit') });
    await pending;
    expect(
      nodes(render()).find((n) => n.props.role === 'alert')!.props.children,
    ).toContain('Trop de tentatives');
    h.signUp.mockResolvedValue({
      data: { user: { id: 'test' }, session: null },
      error: null,
    });
    await submit();
    expect(h.signUp).toHaveBeenCalledTimes(2);
  });
});

describe('email step routing', () => {
  it('explains the handoff before navigating, preserves the email and blocks repeat submits', async () => {
    h.fetch.mockResolvedValue({
      ok: true,
      json: async () => ({ exists: true }),
    });
    field('email', '  Known@Example.com  ');
    await submit();
    expect(h.setEmail).toHaveBeenCalledWith('known@example.com');
    expect(h.replace).not.toHaveBeenCalled();
    expect(h.prefetch).toHaveBeenCalledWith('/login');
    expect(nodes(render()).find((n) => n.type === 'output')).toBeDefined();
    const cleanup = h.effects[0]();
    await submit();
    expect(h.fetch).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(899);
    expect(h.replace).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(h.replace).toHaveBeenCalledExactlyOnceWith('/login');
    cleanup?.();
    expect(h.signUp).not.toHaveBeenCalled();
    expect(visibleHeading()).toBe('Créer un compte');
  });
  it('cancels the automatic handoff if the user leaves signup', async () => {
    h.fetch.mockResolvedValue({
      ok: true,
      json: async () => ({ exists: true }),
    });
    field('email', 'known@example.com');
    await submit();
    render();
    const cleanup = h.effects[0]();
    cleanup?.();
    vi.runAllTimers();
    expect(h.replace).not.toHaveBeenCalled();
  });
  it.each([429, 503])(
    'stays on email after status %s and allows retry',
    async (status) => {
      field('email', 'test@example.com');
      h.fetch.mockResolvedValueOnce({ ok: false, status });
      await submit();
      expect(visibleHeading()).toBe('Créer un compte');
      expect(h.replace).not.toHaveBeenCalled();
      await submit();
      expect(visibleHeading()).toBe('Votre mot de passe');
    },
  );
  it('does not send invalid emails or duplicate requests', async () => {
    field('email', 'bad');
    await submit();
    expect(h.fetch).not.toHaveBeenCalled();
    field('email', 'test@example.com');
    let finish!: (value: unknown) => void;
    h.fetch.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const pending = submit();
    await submit();
    expect(h.fetch).toHaveBeenCalledOnce();
    finish({ ok: true, json: async () => ({ exists: false }) });
    await pending;
    expect(visibleHeading()).toBe('Votre mot de passe');
  });
});

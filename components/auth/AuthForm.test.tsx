import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';

const h = vi.hoisted(() => ({
  haptic: vi.fn(),
  states: [] as unknown[],
  refs: [] as { current: unknown }[],
  i: 0,
  r: 0,
  signIn: vi.fn(),
  recover: vi.fn(),
  replace: vi.fn(),
  focus: vi.fn(),
}));
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useState: (initial: unknown) => {
    const i = h.i++;
    if (!(i in h.states))
      h.states[i] = typeof initial === 'function' ? initial() : initial;
    return [
      h.states[i],
      (value: unknown) => {
        h.states[i] = typeof value === 'function' ? value(h.states[i]) : value;
      },
    ];
  },
  useRef: (initial: unknown) => (h.refs[h.r++] ??= { current: initial }),
  useLayoutEffect: () => {},
  useTransition: () => [false, (fn: () => void) => fn()],
}));
vi.mock('next/link', () => ({ default: 'a' }));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams('next=https://outside.example'),
  useRouter: () => ({ replace: h.replace }),
}));
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: { signInWithPassword: h.signIn, resetPasswordForEmail: h.recover },
  }),
}));
vi.mock('@/components/qard/MotionProvider', () => ({
  useAuthArrival: () => null,
}));
vi.mock('./AuthHandoff', () => ({
  useAuthHandoff: () => ({ email: '', setEmail: () => {} }),
}));
import { AuthForm } from './AuthForm';
import { RecoveryLink } from './RecoveryLink';
import { AuthButtonContent } from './AuthButtonContent';

type Node = ReactElement<{
  children?: unknown;
  name?: string;
  'aria-invalid'?: boolean;
  pending?: boolean;
  onChange?: () => void;
}>;
function nodes(value: unknown): Node[] {
  if (Array.isArray(value)) return value.flatMap(nodes);
  if (!value || typeof value !== 'object' || !('props' in value)) return [];
  const node = value as Node;
  return [node, ...nodes(node.props.children)];
}
function render(mode: 'login' | 'forgot' = 'login') {
  h.i = 0;
  h.r = 0;
  return AuthForm({ mode });
}
function submit(
  values: Record<string, string>,
  mode: 'login' | 'forgot' = 'login',
) {
  return render(mode).props.onSubmit({
    preventDefault() {},
    currentTarget: {
      values,
      elements: { namedItem: () => new HTMLInputElement() },
    },
  });
}
beforeEach(() => {
  h.states = [];
  h.refs = [];
  h.signIn.mockReset();
  h.recover.mockReset();
  h.replace.mockReset();
  h.focus.mockReset();
  vi.stubGlobal(
    'HTMLInputElement',
    class {
      focus = h.focus;
    },
  );
  vi.stubGlobal(
    'FormData',
    class {
      values: Record<string, string>;
      constructor(form: { values: Record<string, string> }) {
        this.values = form.values;
      }
      get(name: string) {
        return this.values[name] ?? null;
      }
    },
  );
  h.haptic.mockReset();
  vi.stubGlobal('window', {
    qardHaptics: h.haptic,
    location: { origin: 'https://qard.test' },
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('authentication interactions', () => {
  it('shows field-level guidance, focuses the first error and makes no invalid request', async () => {
    await submit({ email: 'invalid', password: '' });
    const tree = nodes(render());
    expect(
      tree.find((n) => n.props.name === 'email')?.props['aria-invalid'],
    ).toBe(true);
    expect(
      tree.find((n) => n.props.name === 'password')?.props['aria-invalid'],
    ).toBe(true);
    expect(h.focus).toHaveBeenCalledOnce();
    expect(h.signIn).not.toHaveBeenCalled();
    expect(render().props.noValidate).toBe(true);
    tree.find((n) => n.props.name === 'email')?.props.onChange?.();
    expect(
      nodes(render()).find((n) => n.props.name === 'email')?.props[
        'aria-invalid'
      ],
    ).toBe(false);
  });
  it('prevents duplicate sign-in, keeps waiting feedback, then allows a retry', async () => {
    let finish!: (value: unknown) => void;
    h.signIn.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const values = { email: 'person@example.com', password: 'existing-short' };
    const first = submit(values);
    await submit(values);
    expect(h.signIn).toHaveBeenCalledOnce();
    expect(
      nodes(render()).find((n) => n.type === AuthButtonContent)?.props.pending,
    ).toBe(true);
    finish({ data: {}, error: new Error('Invalid login credentials') });
    await first;
    expect(
      nodes(render()).find((n) => n.type === AuthButtonContent)?.props.pending,
    ).toBe(false);
    expect(h.haptic).not.toHaveBeenCalled();
    h.signIn.mockResolvedValue({ data: { session: {} }, error: null });
    await submit(values);
    expect(h.signIn).toHaveBeenCalledTimes(2);
    expect(h.haptic).toHaveBeenCalledExactlyOnceWith('light');
    expect(h.replace).toHaveBeenCalledWith('/dashboard');
  });
  it('validates recovery locally and sends only one request while waiting', async () => {
    await submit({ email: 'invalid' }, 'forgot');
    expect(h.recover).not.toHaveBeenCalled();
    let finish!: (value: unknown) => void;
    h.recover.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const first = submit({ email: 'person@example.com' }, 'forgot');
    await submit({ email: 'person@example.com' }, 'forgot');
    expect(h.recover).toHaveBeenCalledOnce();
    finish({ error: null });
    await first;
    expect(h.recover).toHaveBeenCalledWith(
      'person@example.com',
      expect.objectContaining({
        redirectTo: 'https://qard.test/auth/callback?next=/reset-password',
      }),
    );
    const sent = render('forgot');
    expect(sent.type).toBe(RecoveryLink);
    expect(sent.props.notice).toContain('Si un compte');
    sent.props.onBack();
    expect(render('forgot').type).toBe('form');
  });
});

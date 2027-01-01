import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';
import type { Profile } from '@/types/database';
const h = vi.hoisted(() => ({
  states: [] as unknown[],
  refs: [] as { current: unknown }[],
  i: 0,
  r: 0,
  fetch: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  begin: vi.fn(),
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
  useRef: (initial: unknown) => (h.refs[h.r++] ??= { current: initial }),
  useCallback: (fn: unknown) => fn,
  useEffect: () => {},
  useLayoutEffect: () => {},
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: h.replace, refresh: h.refresh }),
}));
vi.mock('@/components/qard/MotionProvider', () => ({
  useAuthArrival: () => ({ begin: h.begin }),
}));
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from: () => ({ insert: h.insert, update: h.update }),
  }),
}));
import { OnboardingFlow } from './OnboardingFlow';
type Node = ReactElement<{
  children?: unknown;
  name?: string;
  onChange?: (e: { target: { value: string } }) => void;
  onClick?: () => void;
}>;
function nodes(value: unknown): Node[] {
  if (Array.isArray(value)) return value.flatMap(nodes);
  if (!value || typeof value !== 'object' || !('props' in value)) return [];
  const n = value as Node;
  return [n, ...nodes(n.props.children)];
}
function render() {
  h.i = 0;
  h.r = 0;
  return OnboardingFlow({
    profile: {
      id: 'profile-1',
      display_name: 'Camille',
      slug: 'camille',
      avatar_url: null,
    } as Profile,
  });
}
function field(name: string, value: string) {
  nodes(render()).find((n) => n.props.name === name)!.props.onChange!({
    target: { value },
  });
}
function submit() {
  return render().props.onSubmit({ preventDefault() {} });
}
function heading() {
  return nodes(render()).find((n) => n.type === 'h1')!.props.children;
}
async function finalStep() {
  await submit();
  await submit();
  await submit();
}
beforeEach(() => {
  vi.clearAllMocks();
  h.states = [];
  h.refs = [];
  h.insert.mockResolvedValue({ error: null });
  h.eq.mockResolvedValue({ error: null });
  h.update.mockReturnValue({ eq: h.eq });
  h.fetch.mockResolvedValue({
    ok: true,
    json: async () => ({ available: true }),
  });
  vi.stubGlobal('fetch', h.fetch);
});
describe('guided onboarding', () => {
  it('saves structured names without splitting compound names and preserves a chosen public name', async () => {
    field('firstName', 'Jean Pierre');
    field('lastName', 'De La Tour');
    expect(
      nodes(render()).find((n) => n.props.name === 'displayName')!.props,
    ).toHaveProperty('value', 'Jean Pierre De La Tour');
    field('displayName', 'JP');
    field('lastName', 'De La Tour Martin');
    await finalStep();
    await submit();
    expect(h.update).toHaveBeenCalledWith(
      expect.objectContaining({
        first_name: 'Jean Pierre',
        last_name: 'De La Tour Martin',
        display_name: 'JP',
      }),
    );
  });
  it('Enter advances one step without publishing; Back preserves the name', async () => {
    field('displayName', 'Camille Dupont');
    await submit();
    expect(heading()).toBe('Une adresse à votre image.');
    expect(h.update).not.toHaveBeenCalled();
    nodes(render()).find((n) => n.type === 'button' && n.props.onClick)!.props
      .onClick!();
    expect(
      nodes(render()).find((n) => n.props.name === 'displayName')!.props,
    ).toHaveProperty('value', 'Camille Dupont');
  });
  it('rejects empty names and unavailable slugs without advancing', async () => {
    field('displayName', '  ');
    await submit();
    expect(heading()).toBe('Sous quel nom vous présenter ?');
    field('displayName', 'Camille');
    await submit();
    field('slug', 'reserved-name');
    h.fetch.mockResolvedValue({
      ok: true,
      json: async () => ({ available: false }),
    });
    await submit();
    expect(heading()).toBe('Une adresse à votre image.');
    expect(h.update).not.toHaveBeenCalled();
  });
  it('recovers from a slug network failure and prevents concurrent advances', async () => {
    await submit();
    field('slug', 'new-camille');
    h.fetch.mockRejectedValueOnce(new Error('Hors ligne'));
    await submit();
    expect(heading()).toBe('Une adresse à votre image.');
    let resolve!: (v: unknown) => void;
    h.fetch.mockImplementationOnce(() => new Promise((r) => (resolve = r)));
    const pending = submit();
    await submit();
    expect(h.fetch).toHaveBeenCalledTimes(2);
    resolve({ ok: true, json: async () => ({ available: true }) });
    await pending;
    expect(heading()).toBe('Un visage, une rencontre.');
  });
  it('allows optional photo and contact, saves then signals dashboard arrival', async () => {
    await finalStep();
    expect(h.update).not.toHaveBeenCalled();
    await submit();
    expect(h.insert).not.toHaveBeenCalled();
    expect(h.update).toHaveBeenCalledWith(
      expect.objectContaining({
        onboarding_completed: true,
        published: true,
        display_name: 'Camille',
      }),
    );
    expect(h.eq).toHaveBeenCalledWith('id', 'profile-1');
    expect(h.begin).toHaveBeenCalledOnce();
    expect(h.replace).toHaveBeenCalledWith('/dashboard?bienvenue=1');
  });
  it('keeps the card private when continuing as a draft', async () => {
    await finalStep();
    await render().props.onSubmit({
      preventDefault() {},
      nativeEvent: { submitter: { getAttribute: () => 'draft' } },
    });
    expect(h.update).toHaveBeenCalledWith(
      expect.objectContaining({ onboarding_completed: true, published: false }),
    );
    expect(h.replace).toHaveBeenCalledWith('/dashboard?bienvenue=1');
  });
  it('does not complete onboarding when saving a contact fails', async () => {
    await finalStep();
    field('contact', '@camille');
    h.insert.mockResolvedValueOnce({
      error: new Error('Enregistrement impossible'),
    });
    await submit();
    expect(h.update).not.toHaveBeenCalled();
    expect(h.replace).not.toHaveBeenCalled();
    await submit();
    expect(h.update).toHaveBeenCalledOnce();
    expect(h.replace).toHaveBeenCalledOnce();
  });
  it('does not duplicate a saved contact when retrying a failed profile save', async () => {
    await finalStep();
    field('contact', '@camille');
    h.eq.mockResolvedValueOnce({ error: new Error('Réessayez') });
    await submit();
    expect(h.replace).not.toHaveBeenCalled();
    await submit();
    expect(h.insert).toHaveBeenCalledOnce();
    expect(h.replace).toHaveBeenCalledOnce();
  });
});

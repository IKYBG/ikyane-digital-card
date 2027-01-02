import { beforeEach, expect, it, vi } from 'vitest';
import { GET } from './route';

const stub = vi.hoisted(() => ({
  getUser: vi.fn(),
  rpc: vi.fn(),
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  maybeSingle: vi.fn(),
}));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: stub.getUser } }),
}));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => stub }));

async function check(slug = 'ancienne') {
  const response = await GET(
    new Request('https://qard.test/api/slugs/' + slug),
    {
      params: Promise.resolve({ slug }),
    },
  );
  return {
    status: response.status,
    cache: response.headers.get('cache-control'),
    ...(await response.json()),
  };
}
beforeEach(() => {
  vi.clearAllMocks();
  stub.rpc.mockResolvedValue({ data: false });
  stub.getUser.mockResolvedValue({ data: { user: { id: 'owner' } } });
  stub.from.mockReturnValue(stub);
  stub.select.mockReturnValue(stub);
  stub.eq.mockReturnValue(stub);
  stub.maybeSingle.mockResolvedValue({ data: null });
});
it('checks the normalized alias against the signed-in owner, including private profiles', async () => {
  stub.maybeSingle.mockResolvedValue({ data: { profile_id: 'profile' } });
  expect(await check('Ancienne')).toEqual({
    status: 200,
    available: true,
    cache: 'private, no-store',
  });
  expect(stub.from).toHaveBeenCalledWith('qard_slug_aliases');
  expect(stub.select).toHaveBeenCalledWith(
    'profile_id, qard_profiles!inner(id)',
  );
  expect(stub.eq.mock.calls).toEqual([
    ['slug', 'ancienne'],
    ['qard_profiles.user_id', 'owner'],
  ]);
});
it('keeps other owners, active slugs and retired addresses unavailable', async () => {
  expect(await check()).toMatchObject({ status: 200, available: false });
});
it('never exposes a private alias to a signed-out request', async () => {
  stub.getUser.mockResolvedValue({
    data: { user: null },
    error: { name: 'AuthSessionMissingError' },
  });
  expect(await check()).toMatchObject({ status: 200, available: false });
  expect(stub.from).not.toHaveBeenCalled();
});
it('does not mislabel a failed ownership check as a taken slug', async () => {
  stub.maybeSingle.mockResolvedValue({ error: new Error('failed') });
  expect(await check()).toMatchObject({ status: 503, available: false });
});
it('keeps free and reserved slugs on the fast path', async () => {
  stub.rpc.mockResolvedValue({ data: true });
  expect(await check('libre')).toMatchObject({ status: 200, available: true });
  expect(await check('dashboard')).toMatchObject({
    status: 400,
    available: false,
  });
  expect(stub.getUser).not.toHaveBeenCalled();
});

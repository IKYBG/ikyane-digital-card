import { beforeEach, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
const stub = vi.hoisted(() => ({
  getClaims: vi.fn(),
  rpc: vi.fn(),
  rate: vi.fn(),
  card: vi.fn(),
}));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getClaims: stub.getClaims } }),
}));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({ rpc: stub.rpc }),
}));
vi.mock('@/lib/security/rate-limit', () => ({ allowRequest: stub.rate }));
vi.mock('@/lib/qard/data', () => ({ getPublicQard: stub.card }));
import { POST } from './route';
const origin = 'https://qard.test';
const id = '7bbc98c5-08a5-43af-815f-dc7a6aef4298';
const command = { action: 'card', id };
function send(body: unknown, source = origin) {
  return POST(
    new Request(origin + '/api/friends', {
      method: 'POST',
      headers: { origin: source },
      body: JSON.stringify(body),
    }),
  );
}
beforeEach(() => {
  vi.resetAllMocks();
  stub.getClaims.mockResolvedValue({ data: { claims: { sub: 'signed-in' } } });
  stub.rate.mockResolvedValue(true);
  stub.rpc.mockResolvedValue({ data: { profileId: 'peer', slug: 'lucas' } });
});
it('authenticates and binds actions to the session before server access', async () => {
  expect((await send(command, 'https://other.test')).status).toBe(403);
  expect((await send({ ...command, p_user: 'someone' })).status).toBe(400);
  stub.getClaims.mockResolvedValue({ data: null });
  expect((await send(command)).status).toBe(401);
  expect(stub.rpc).not.toHaveBeenCalled();
});
it('limits invites per user without preventing sharing revocation', async () => {
  stub.rate.mockResolvedValue(false);
  expect((await send({ action: 'invite', slug: '@lucas' })).status).toBe(429);
  expect(stub.rpc).not.toHaveBeenCalled();
  stub.rpc.mockResolvedValue({ data: { sharing: false, people: [] } });
  expect((await send({ action: 'disable' })).status).toBe(200);
  expect(stub.rpc).toHaveBeenCalledWith('qard_friends', {
    p_user: 'signed-in',
    p_action: 'disable',
  });
});
it('does not even request card data without active consent', async () => {
  stub.rpc.mockResolvedValue({ data: { error: 'unavailable' } });
  expect((await send(command)).status).toBe(409);
  expect(stub.card).not.toHaveBeenCalled();
});
it.each([
  null,
  { profile: { id: 'other', published: true } },
  { profile: { id: 'peer', published: false } },
])('discards stale cards %j', async (card) => {
  stub.card.mockResolvedValue(card);
  expect((await send(command)).status).toBe(409);
});
it('loads the authorized public card afresh, never the private snapshot', async () => {
  const card = { profile: { id: 'peer', published: true } };
  stub.card.mockResolvedValue(card);
  const res = await send(command);
  expect(stub.rpc).toHaveBeenCalledWith('qard_friends', {
    p_user: 'signed-in',
    p_action: 'card',
    p_id: id,
  });
  expect(stub.card).toHaveBeenCalledWith('lucas');
  expect(res.headers.get('Cache-Control')).toContain('no-store');
  expect(await res.json()).toEqual({ card });
});

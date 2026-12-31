import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
const m = vi.hoisted(() => ({
  getUser: vi.fn(),
  getClaims: vi.fn(),
  signOut: vi.fn(),
  rpc: vi.fn(),
  list: vi.fn(),
  remove: vi.fn(),
  deleteUser: vi.fn(),
}));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: m }),
}));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    rpc: m.rpc,
    storage: { from: () => m },
    auth: { admin: m },
  }),
}));
vi.mock('@/lib/server/observability', async () => ({
  ...(await import('@/lib/security/origin')),
  reportServerError: () => 'test',
}));
import { DELETE } from './route';
const remove = (confirmation = 'SUPPRIMER', origin = 'https://qard.test') =>
  DELETE(
    new Request('https://qard.test/api/account', {
      method: 'DELETE',
      headers: { origin },
      body: JSON.stringify({ confirmation }),
    }),
  );
describe('account erasure', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('QARD_DEDICATED_AUTH', 'true');
    m.getUser.mockResolvedValue({
      data: { user: { id: 'me', last_sign_in_at: new Date().toISOString() } },
    });
    m.getClaims.mockResolvedValue({
      data: { claims: { sub: 'me', session_id: 'session' } },
    });
    m.rpc.mockResolvedValue({ data: 'ready' });
    m.list.mockResolvedValue({ data: [] });
    for (const f of [m.signOut, m.remove, m.deleteUser])
      f.mockResolvedValue({ error: null });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });
  it('requires same-origin and explicit confirmation', async () => {
    expect((await remove('', 'https://other.test')).status).toBe(403);
    expect((await remove('oui')).status).toBe(400);
    expect(m.getUser).not.toHaveBeenCalled();
  });
  it('requires a valid session', async () => {
    m.getUser.mockResolvedValue({ data: { user: null } });
    expect((await remove()).status).toBe(401);
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it.each([null, { sub: 'other', session_id: 's' }, { sub: 'me' }])(
    'checks the verified session %j',
    async (claims) => {
      m.getClaims.mockResolvedValue({ data: { claims } });
      expect((await remove()).status).toBe(403);
      expect(m.rpc).not.toHaveBeenCalled();
    },
  );
  it('rejects a stale session even when another device just signed in', async () => {
    m.rpc.mockResolvedValue({ data: 'reauth' });
    expect((await remove()).status).toBe(403);
    expect(m.rpc).toHaveBeenCalledWith('qard_begin_erasure', {
      p_user: 'me',
      p_session: 'session',
      p_dedicated: true,
    });
    expect(m.list).not.toHaveBeenCalled();
  });
  it.each(['blocked', null, true, false, 'unknown'])(
    'refuses to delete without explicit readiness %j',
    async (data) => {
      m.rpc.mockResolvedValue({ data });
      expect((await remove()).status).toBe(503);
      expect(m.list).not.toHaveBeenCalled();
      expect(m.deleteUser).not.toHaveBeenCalled();
    },
  );
  it('fails closed without migration', async () => {
    m.rpc.mockResolvedValue({ error: { message: 'unavailable' } });
    expect((await remove()).status).toBe(500);
    expect(m.list).not.toHaveBeenCalled();
    expect(m.deleteUser).not.toHaveBeenCalled();
  });
  it('leaves the card unchanged without explicit activation', async () => {
    vi.stubEnv('QARD_DEDICATED_AUTH', undefined);
    expect((await remove()).status).toBe(503);
    expect(m.rpc).not.toHaveBeenCalled();
    expect(m.list).not.toHaveBeenCalled();
    expect(m.deleteUser).not.toHaveBeenCalled();
  });
  it('never signals success after a failed final deletion', async () => {
    m.deleteUser.mockResolvedValue({ error: new Error('late conflict') });
    expect((await remove()).status).toBe(202);
    expect(m.signOut).not.toHaveBeenCalled();
  });
  it('cleans both buckets before auth, then clears cookies', async () => {
    const last = { data: [{ id: 'one', name: 'file.webp' }] };
    m.list
      .mockResolvedValueOnce({
        data: Array.from({ length: 100 }, (_, i) => ({
          id: String(i),
          name: i + '.webp',
        })),
      })
      .mockResolvedValueOnce(last)
      .mockResolvedValueOnce(last);
    expect((await remove()).status).toBe(204);
    expect(m.list).toHaveBeenCalledTimes(5);
    expect(m.list).toHaveBeenNthCalledWith(
      2,
      'me',
      expect.objectContaining({ offset: 100 }),
    );
    expect(m.remove).toHaveBeenCalledTimes(3);
    expect(m.remove).toHaveBeenLastCalledWith(['me/file.webp']);
    expect(m.deleteUser).toHaveBeenCalledWith('me');
    expect(m.signOut).toHaveBeenCalledOnce();
  });
  it('cleans archived media under the account, even in nested folders', async () => {
    m.list
      .mockResolvedValueOnce({ data: [{ id: null, name: 'archive' }] })
      .mockResolvedValueOnce({ data: [{ id: null, name: 'old' }] })
      .mockResolvedValueOnce({ data: [{ id: 'photo', name: 'avatar.webp' }] });
    expect((await remove()).status).toBe(204);
    expect(m.remove).toHaveBeenCalledExactlyOnceWith([
      'me/archive/old/avatar.webp',
    ]);
    expect(m.deleteUser).toHaveBeenCalledWith('me');
  });
  it.each(['..', '.', '../other', 'folder/other', ''])(
    'does not follow an invalid storage entry %s',
    async (name) => {
      m.list.mockResolvedValueOnce({ data: [{ id: null, name }] });
      expect((await remove()).status).toBe(202);
      expect(m.remove).not.toHaveBeenCalled();
      expect(m.deleteUser).not.toHaveBeenCalled();
    },
  );
  it('keeps the identity when storage silently leaves an object behind', async () => {
    m.list.mockResolvedValue({
      data: [{ id: 'one', name: 'still-here.webp' }],
    });
    expect((await remove()).status).toBe(202);
    expect(m.deleteUser).not.toHaveBeenCalled();
    expect(m.signOut).not.toHaveBeenCalled();
  });
  it('keeps the identity if the final check of the second bucket fails', async () => {
    m.list
      .mockResolvedValueOnce({ data: [] })
      .mockResolvedValueOnce({ data: [] })
      .mockResolvedValueOnce({ data: [] })
      .mockResolvedValueOnce({ error: new Error('unavailable') });
    expect((await remove()).status).toBe(202);
    expect(m.deleteUser).not.toHaveBeenCalled();
  });
  it('retains the request when storage cleanup fails', async () => {
    m.list.mockResolvedValueOnce({ data: [{ id: 'one', name: 'file.webp' }] });
    m.remove.mockResolvedValue({ error: new Error('failed') });
    expect((await remove()).status).toBe(202);
    expect(m.deleteUser).not.toHaveBeenCalled();
  });
});

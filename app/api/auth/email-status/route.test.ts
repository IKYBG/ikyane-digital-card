import { beforeEach, describe, expect, it, vi } from 'vitest';
const h = vi.hoisted(() => ({ allow: vi.fn(), rpc: vi.fn(), result: vi.fn() }));
vi.mock('@/lib/security/rate-limit', () => ({
  allowRequest: h.allow,
  analyticsKey: () => 'hashed-ip',
}));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({ rpc: h.rpc }),
}));
import { POST } from './route';
function request(
  body: string,
  origin = 'https://qard.test',
  type = 'application/json',
) {
  return new Request('https://qard.test/api/auth/email-status', {
    method: 'POST',
    headers: { origin, 'content-type': type },
    body,
  });
}
beforeEach(() => {
  h.allow.mockReset().mockResolvedValue(true);
  h.result.mockReset().mockResolvedValue({ data: true, error: null });
  h.rpc.mockReset().mockReturnValue({ abortSignal: h.result });
});
describe('email status', () => {
  it.each([true, false])(
    'returns only existence (%s), normalized and uncached',
    async (exists) => {
      h.result.mockResolvedValue({ data: exists, error: null });
      const response = await POST(
        request(JSON.stringify({ email: ' KNOWN@Example.com ' })),
      );
      expect(await response.json()).toEqual({ exists });
      expect(response.headers.get('Cache-Control')).toContain('no-store');
      expect(h.rpc).toHaveBeenCalledWith('qard_email_exists', {
        p_email: 'known@example.com',
      });
    },
  );
  it.each(['{}', '{', '{"email":"bad"}', '{"email":4}'])(
    'rejects invalid payload %s before lookup',
    async (body) => {
      expect((await POST(request(body))).status).toBe(400);
      expect(h.rpc).not.toHaveBeenCalled();
    },
  );
  it('rejects cross-origin calls and non-JSON payloads', async () => {
    expect((await POST(request('{}', 'https://other.test'))).status).toBe(403);
    expect(
      (await POST(request('{}', 'https://qard.test', 'text/plain'))).status,
    ).toBe(415);
    expect(h.rpc).not.toHaveBeenCalled();
  });
  it('limits requests before querying accounts', async () => {
    h.allow.mockResolvedValue(false);
    expect((await POST(request('{"email":"a@example.com"}'))).status).toBe(429);
    expect(h.rpc).not.toHaveBeenCalled();
  });
  it('does not turn a backend error into an absent account', async () => {
    h.result.mockResolvedValue({
      data: null,
      error: { message: 'private detail' },
    });
    const response = await POST(request('{"email":"a@example.com"}'));
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain('private detail');
  });
  it('rejects oversized payloads', async () => {
    expect((await POST(request(' '.repeat(1025)))).status).toBe(413);
    expect(h.rpc).not.toHaveBeenCalled();
  });
});

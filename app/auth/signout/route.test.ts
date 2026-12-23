import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
const sdk = vi.hoisted(() => ({ signOut: vi.fn(), create: vi.fn() }));
vi.mock('@supabase/ssr', () => ({ createServerClient: sdk.create }));
import { POST } from './route';
const base = 'sb-example-auth-token';
function request(origin: string | null = 'https://qard.test') {
  return new NextRequest('https://qard.test/auth/signout', {
    method: 'POST',
    headers: {
      ...(origin ? { origin } : {}),
      cookie: `${base}.0=stale; ${base}.1=chunk; ${base}-code-verifier=old; ${base}-user=old; preference=light; sb-other-auth-token=untouched`,
    },
  });
}
beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'public-test-key');
  sdk.signOut.mockReset().mockResolvedValue({ error: null });
  sdk.create.mockReset().mockReturnValue({ auth: { signOut: sdk.signOut } });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
describe('logout', () => {
  it.each([null, 'https://external.test', 'null'])(
    'rejects a foreign or missing origin (%s)',
    async (origin) => {
      expect((await POST(request(origin))).status).toBe(403);
      expect(sdk.create).not.toHaveBeenCalled();
    },
  );
  it.each(['valid', 'expired', 'offline'])(
    'clears only this project cookies with a %s session',
    async (scenario) => {
      if (scenario === 'expired')
        sdk.signOut.mockResolvedValue({
          error: { code: 'refresh_token_not_found' },
        });
      if (scenario === 'offline')
        sdk.signOut.mockRejectedValue(new Error('Network failed'));
      const response = await POST(request());
      expect(response.status).toBe(204);
      expect(sdk.signOut).toHaveBeenCalledWith({ scope: 'local' });
      for (const suffix of ['', '.0', '.1', '-code-verifier', '-user']) {
        expect(response.cookies.get(base + suffix)).toMatchObject({
          value: '',
          maxAge: 0,
          path: '/',
          secure: true,
        });
      }
      expect(response.cookies.has('preference')).toBe(false);
      expect(response.cookies.has('sb-other-auth-token')).toBe(false);
      expect(response.headers.get('Cache-Control')).toContain('no-store');
    },
  );
  it('also clears chunks written while the SDK refreshes', async () => {
    sdk.create.mockImplementation((_url, _key, options) => {
      options.cookies.setAll([
        { name: `${base}.2`, value: 'refreshed', options: { path: '/' } },
      ]);
      return { auth: { signOut: sdk.signOut } };
    });
    expect((await POST(request())).cookies.get(`${base}.2`)).toMatchObject({
      value: '',
      maxAge: 0,
    });
  });
  it('reports configuration failures instead of claiming logout', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    expect((await POST(request())).status).toBe(503);
  });
});

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getProviders } from './providers';
import { startSocialAuth, supportsSocialAuth } from './social';
import { safeRedirectPath } from '@/lib/security/redirect';
const oauth = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({ auth: { signInWithOAuth: oauth } }),
}));
const base = 'https://demo.supabase.co';
const site = 'https://myqard.vercel.app';
function browser(native = false) {
  return {
    location: { origin: site, assign: vi.fn() },
    ...(native
      ? {
          qardHaptics: vi.fn(),
          qardSignIn: vi.fn().mockResolvedValue('cancelled'),
        }
      : {}),
  };
}
beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', base);
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'demo');
  oauth.mockReset().mockImplementation(({ provider, options }) => ({
    data: {
      url:
        base +
        '/auth/v1/authorize?' +
        new URLSearchParams({
          provider,
          redirect_to: options.redirectTo,
          code_challenge: 'test',
        }),
    },
  }));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it('shows only enabled methods and keeps email available on service failure', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          external: { apple: true, google: 'true', facebook: true },
        }),
      )
      .mockResolvedValueOnce(
        Response.json({ external: { google: true }, disable_signup: true }),
      )
      .mockRejectedValueOnce(new Error()),
  );
  expect(await getProviders()).toEqual(['apple']);
  expect(await getProviders(true)).toEqual([]);
  expect(await getProviders()).toEqual([]);
});
it.each(['apple', 'google'] as const)(
  'opens %s once via the allowlisted web callback',
  async (provider) => {
    const host = browser();
    expect(await startSocialAuth(provider, host)).toBe('opening');
    expect(oauth).toHaveBeenCalledWith({
      provider,
      options: {
        skipBrowserRedirect: true,
        redirectTo: site + '/auth/callback?next=/onboarding',
      },
    });
    expect(host.location.assign).toHaveBeenCalledTimes(1);
  },
);
it('keeps the web view on Qard when a native session is cancelled', async () => {
  const host = browser(true);
  expect(await startSocialAuth('apple', host)).toBe('cancelled');
  expect(host.qardSignIn).toHaveBeenCalledOnce();
  expect(host.location.assign).not.toHaveBeenCalled();
  expect(oauth.mock.calls[0][0].options.redirectTo).toBe(
    'app.myqard.ios://auth/callback',
  );
  delete host.qardSignIn;
  expect(supportsSocialAuth(host)).toBe(false);
});
it('does not navigate on a malformed authorization response', async () => {
  const host = browser();
  oauth.mockResolvedValueOnce({ data: { url: 'https://example.com/' } });
  await expect(startSocialAuth('google', host)).rejects.toThrow();
  expect(host.location.assign).not.toHaveBeenCalled();
  expect(safeRedirectPath('/x/..//example.com')).toBe('/dashboard');
});

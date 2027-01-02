import { beforeEach, it, expect, vi } from 'vitest';
const exchange = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { exchangeCodeForSession: exchange } }),
}));
import { GET } from './route';
beforeEach(() => {
  vi.clearAllMocks();
  exchange.mockResolvedValue({
    data: { user: { id: 'test-user' }, redirectType: 'PASSWORD_RECOVERY' },
    error: null,
  });
});
it('returns a social session to onboarding without enabling password recovery', async () => {
  exchange.mockResolvedValueOnce({
    data: { user: { id: 'test' } },
    error: null,
  });
  const response = await GET(
    new Request(
      'https://qard.example/auth/callback?code=login&next=/onboarding',
    ),
  );
  expect(response.headers.get('location')).toBe(
    'https://qard.example/onboarding',
  );
  expect(response.cookies.get('qard-recovery')).toBeUndefined();
});
it('does not present a cancelled login as an outage', async () => {
  const response = await GET(
    new Request('https://qard.example/auth/callback?error=access_denied'),
  );
  expect(exchange).not.toHaveBeenCalled();
  expect(response.headers.get('location')).toBe('https://qard.example/login');
});
it('marks a completed recovery callback for a short-lived reset form', async () => {
  const response = await GET(
    new Request(
      'https://qard.example/auth/callback?code=test-only&next=/reset-password',
    ),
  );
  expect(response.headers.get('location')).toBe(
    'https://qard.example/reset-password',
  );
  const marker = response.cookies.get('qard-recovery');
  expect(marker?.value).toBe('test-user');
  expect(marker?.httpOnly).toBe(true);
  expect(marker?.secure).toBe(true);
  expect(marker?.path).toBe('/reset-password');
  expect(marker?.maxAge).toBe(600);
});
it('does not open recovery after a failed or unrelated callback', async () => {
  exchange.mockResolvedValueOnce({
    data: { user: null },
    error: new Error('expired'),
  });
  const failed = await GET(
    new Request(
      'https://qard.example/auth/callback?code=test-only&next=/reset-password',
    ),
  );
  expect(failed.headers.get('location')).toContain(
    '/reset-password?error=expired',
  );
  expect(failed.cookies.get('qard-recovery')?.maxAge).toBe(0);
  const login = await GET(
    new Request(
      'https://qard.example/auth/callback?code=test-only&next=/dashboard',
    ),
  );
  expect(login.cookies.get('qard-recovery')).toBeUndefined();
});

it('cannot turn an ordinary sign-in into a password reset by changing next', async () => {
  exchange.mockResolvedValueOnce({
    data: { user: { id: 'normal-login' }, redirectType: null },
    error: null,
  });
  const response = await GET(
    new Request(
      'https://qard.example/auth/callback?code=login&next=/reset-password',
    ),
  );
  expect(response.cookies.get('qard-recovery')?.value).toBe('');
  expect(response.headers.get('cache-control')).toContain('no-store');
});

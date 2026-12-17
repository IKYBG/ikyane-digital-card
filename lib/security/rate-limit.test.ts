import { afterEach, it, expect, vi } from 'vitest';
vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn() }));
import { analyticsKey } from './rate-limit';
afterEach(() => vi.unstubAllEnvs());
it('ignores forged forwarded IP outside a trusted Vercel deployment', () => {
  vi.stubEnv('ANALYTICS_RATE_LIMIT_SALT', 'test-only');
  vi.stubEnv('VERCEL', '');
  const first = new Request('https://qard.test', { headers: { 'x-forwarded-for': '1.1.1.1' } });
  const second = new Request('https://qard.test', { headers: { 'x-forwarded-for': '2.2.2.2' } });
  expect(analyticsKey(first)).toBe(analyticsKey(second));
});
it('fails closed when the salt is missing', () => {
  vi.stubEnv('ANALYTICS_RATE_LIMIT_SALT', '');
  expect(() => analyticsKey(new Request('https://qard.test'))).toThrow();
});

import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { beginRecovery, recoveryToken } from './recovery';

const auth = vi.hoisted(() => ({
  initialize: vi.fn(async () => ({})),
  stopAutoRefresh: vi.fn(),
  verifyOtp: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => ({ auth })),
}));
const token = 'a'.repeat(56);
const project = 'https://project.supabase.co';
const url = project + '/auth/v1/verify?token=' + token + '&type=recovery';
const direct =
  'https://myqard.vercel.app/reset-password#type=recovery&token_hash=' + token;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', project);
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'public-test');
  auth.verifyOtp.mockResolvedValue({ data: { session: {} }, error: null });
  auth.updateUser.mockResolvedValue({ error: null });
  auth.signOut.mockResolvedValue({ error: null });
});
afterEach(() => vi.unstubAllEnvs());

describe('password recovery across devices', () => {
  it('keeps a copyable Qard link when the email provider rewrites the button', () => {
    const html = readFileSync('supabase/templates/recovery.html', 'utf8')
      .replaceAll('{{ .TokenHash }}', token)
      .replaceAll('&amp;', '&');
    expect(html).toContain(`href="${direct}"`);
    const text = html.replace(/<[^>]+>/g, ' ');
    const link = text.split(/\s+/).find((word) => word.startsWith('https://'));
    expect(link).toBe(direct);
    expect(recoveryToken(link!)).toBe(token);
  });
  it('accepts both mail formats and ignores localhost without following it', () => {
    expect(
      recoveryToken(url + '&redirect_to=http%3A%2F%2Flocalhost%3A3000'),
    ).toBe(token);
    expect(recoveryToken(direct)).toBe(token);
    expect(auth.verifyOtp).not.toHaveBeenCalled();
  });
  it.each([
    'https://example.com/',
    url.replace('project.', 'other.'),
    url.replace('https:', 'http:'),
    url.replace('recovery', 'signup'),
    url.replace('verify', 'other'),
    url.replace(token, 'bad'),
    direct.replace('myqard.vercel.app', 'myqard.vercel.app.example.com'),
    direct.replace('#', '?'),
    direct.replace('recovery', 'magiclink'),
    'not a link',
  ])('rejects unrelated or malformed links (%#)', (value) => {
    expect(recoveryToken(value)).toBeNull();
  });
  it('consumes the token only on submit, lets the user correct a rejected password, and closes the temporary session', async () => {
    const reset = beginRecovery(token);
    expect(auth.verifyOtp).not.toHaveBeenCalled();
    auth.updateUser.mockResolvedValueOnce({ error: { code: 'same_password' } });
    expect(await reset('same-password')).toContain('différent');
    expect(await reset('new-password')).toBe('saved');
    expect(auth.verifyOtp).toHaveBeenCalledExactlyOnceWith({
      type: 'recovery',
      token_hash: token,
    });
    expect(auth.signOut).toHaveBeenCalledExactlyOnceWith({ scope: 'local' });
    expect(await reset('again')).toBe('expired');
    expect(auth.updateUser).toHaveBeenCalledTimes(2);
  });
  it('never updates an existing account when verification fails or yields no session', async () => {
    for (const error of [null, { status: 403, code: 'otp_expired' }]) {
      auth.verifyOtp.mockResolvedValueOnce({ data: { session: null }, error });
      expect(await beginRecovery(token)('new-password')).toBe('expired');
    }
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
  it('allows another verification after a temporary outage', async () => {
    auth.verifyOtp.mockResolvedValueOnce({
      data: { session: null },
      error: { status: 503 },
    });
    const reset = beginRecovery(token);
    expect(await reset('new-password')).toContain('connexion');
    expect(await reset('new-password')).toBe('saved');
    expect(auth.verifyOtp).toHaveBeenCalledTimes(2);
  });
});

import { describe, expect, it } from 'vitest';
import { safeRedirectPath } from './redirect';

describe('login redirects', () => {
  it.each(['//evil.test', '/\\evil.test', '/\t/evil.test', 'https://evil.test', 'javascript:alert(1)', '/\n/evil.test'])('rejects %j', (value) => {
    expect(safeRedirectPath(value)).toBe('/dashboard');
  });
  it.each(['/dashboard', '/reset-password', '/dashboard?tab=qr#share'])('keeps %s', (path) => {
    expect(safeRedirectPath(path)).toBe(path);
  });
});

import { describe, expect, it } from 'vitest';
import { authDirection, publicAuthArrival } from './motion';

describe('public authentication motion', () => {
  it('reverses the form movement when the user returns', () => {
    expect(authDirection('/signup', '/login')).toBe(1);
    expect(authDirection('/login', '/signup')).toBe(-1);
    expect(authDirection('/login', '/forgot-password')).toBe(1);
    expect(authDirection('/forgot-password', '/login')).toBe(-1);
    expect(authDirection('/login', '/login')).toBe(0);
  });
  it('limits the entrance animation to the landing/auth handoff', () => {
    expect(publicAuthArrival('/', '/signup')?.y).toBeGreaterThan(0);
    expect(publicAuthArrival('/login', '/')?.y).toBeLessThan(0);
    expect(publicAuthArrival(null, '/login')).toBeNull();
    expect(publicAuthArrival('/signup', '/login')).toBeNull();
    expect(publicAuthArrival('/dashboard', '/dashboard/editor')).toBeNull();
    expect(publicAuthArrival('/u/example', '/')).toBeNull();
  });
});

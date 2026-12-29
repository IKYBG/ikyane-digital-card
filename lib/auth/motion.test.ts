import { describe, expect, it } from 'vitest';
import { publicAuthArrival } from './motion';

describe('public authentication motion', () => {
  it('limits the entrance animation to the landing/auth handoff', () => {
    expect(publicAuthArrival('/', '/signup')?.y).toBeGreaterThan(0);
    expect(publicAuthArrival('/login', '/')?.y).toBeLessThan(0);
    expect(publicAuthArrival(null, '/login')).toBeNull();
    expect(publicAuthArrival('/signup', '/login')).toBeNull();
    expect(publicAuthArrival('/dashboard', '/dashboard/editor')).toBeNull();
    expect(publicAuthArrival('/u/example', '/')).toBeNull();
  });
});

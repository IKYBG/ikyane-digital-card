import { beforeEach, it, expect, vi } from 'vitest';
import type { ReactElement } from 'react';
const h = vi.hoisted(() => ({
  state: undefined as { path: string; email: string } | undefined,
  path: '/signup',
}));
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useState: (initial: typeof h.state) => {
    if (!h.state) h.state = initial;
    return [
      h.state,
      (next: typeof h.state) => {
        h.state = next;
      },
    ];
  },
}));
vi.mock('next/navigation', () => ({ usePathname: () => h.path }));
import { AuthHandoffProvider } from './AuthHandoff';
function render() {
  // React repeats a render after an adjustment of state within that component.
  AuthHandoffProvider({ children: null });
  return (
    AuthHandoffProvider({ children: null }) as ReactElement<{
      value: { email: string; setEmail: (email: string) => void };
    }>
  ).props.value;
}
beforeEach(() => {
  h.state = undefined;
  h.path = '/signup';
});
it('keeps the recognized email on arrival in login, then clears it for a new intentional signup', () => {
  render().setEmail('camille@example.com');
  h.path = '/login';
  expect(render().email).toBe('camille@example.com');
  h.path = '/signup';
  expect(render().email).toBe('');
  h.path = '/login';
  expect(render().email).toBe('');
});
it('does not repeat the recognized-email explanation after visiting another auth flow', () => {
  render().setEmail('camille@example.com');
  h.path = '/login';
  render();
  h.path = '/forgot-password';
  expect(render().email).toBe('');
  h.path = '/login';
  expect(render().email).toBe('');
});

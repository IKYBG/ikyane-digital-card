import { expect, it, vi } from 'vitest';
import { revealWorkspace, revealFrames, revealTiming } from './motion';
it.each([
  '/dashboard',
  '/dashboard/editor',
  '/dashboard/appearance',
  '/dashboard/qr',
  '/dashboard/links',
  '/dashboard/settings',
  '/dashboard/analytics',
])('reveals %s without lateral travel', (path) => {
  const animate = vi.fn();
  revealWorkspace({ animate } as unknown as HTMLElement, path);
  expect(animate).toHaveBeenCalledExactlyOnceWith(revealFrames, revealTiming);
  expect(revealFrames.map((frame) => frame.transform)).toEqual([
    'translateY(6px)',
    'translateY(0px)',
  ]);
  expect(revealFrames.at(-1)?.opacity).toBe(1);
});

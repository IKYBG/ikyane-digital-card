import { expect, it, vi } from 'vitest';
import { revealWorkspace, revealFrames, revealTiming } from './motion';
it.each([
  '/dashboard',
  '/dashboard/editor',
  '/dashboard/appearance',
  '/dashboard/qr',
  '/dashboard/links',
  '/dashboard/settings',
  '/dashboard/friends',
  '/dashboard/analytics',
])('reveals %s without lateral travel', (path) => {
  const animate = vi.fn();
  revealWorkspace({ animate } as unknown as HTMLElement, path);
  expect(animate).toHaveBeenCalledExactlyOnceWith(revealFrames, revealTiming);
  expect(revealFrames.every((frame) => !('opacity' in frame))).toBe(true);
  expect(revealFrames[0].clipPath).toContain('round 36px');
  expect(revealFrames.at(-1)?.transform).toBe('translate3d(0, 0, 0)');
  expect(
    revealFrames.every(
      (frame) => !String(frame.transform).includes('translateX'),
    ),
  ).toBe(true);
});

it('does not zoom from the avatar when returning from a detail', () => {
  const animate = vi.fn();
  revealWorkspace(
    { animate } as unknown as HTMLElement,
    '/dashboard/menu',
    '/dashboard/qr',
  );
  expect(animate).toHaveBeenCalledExactlyOnceWith(revealFrames, revealTiming);
});

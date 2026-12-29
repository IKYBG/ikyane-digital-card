import { afterEach, expect, it, vi } from 'vitest';
import { haptic } from './haptics';
afterEach(() => vi.unstubAllGlobals());
it('keeps the original impact on older iOS bridges that ignore card context', () => {
  const feedback = vi.fn();
  vi.stubGlobal('window', { qardHaptics: (kind: string) => feedback(kind) });
  haptic('light', 'card');
  haptic('soft', 'card');
  expect(feedback.mock.calls).toEqual([['light'], ['soft']]);
});
it('stays silent during SSR and on browsers or older native builds', () => {
  expect(() => haptic('selection')).not.toThrow();
  vi.stubGlobal('window', {});
  expect(() => haptic('soft')).not.toThrow();
});
it('uses the installed native capability without blocking the action', () => {
  const feedback = vi.fn();
  vi.stubGlobal('window', { qardHaptics: feedback });
  haptic('success');
  expect(feedback).toHaveBeenCalledWith('success');
  feedback.mockImplementation(() => {
    throw new Error('unavailable');
  });
  expect(() => haptic('soft')).not.toThrow();
});

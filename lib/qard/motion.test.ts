import { expect, it } from 'vitest';
import { pushFrames, pushTiming } from './motion';
it('places the screen edge at its measured positions without double easing', () => {
  const frames = pushFrames(1, 100);
  expect(pushTiming).toEqual({ duration: 350, easing: 'linear' });
  expect(frames).toHaveLength(22);
  expect(frames[0].transform).toBe('translate3d(100%, 0, 0)');
  expect(frames[10].transform).toBe('translate3d(10%, 0, 0)');
  expect(frames.at(-1)).toEqual({
    transform: 'translate3d(0%, 0, 0)',
    opacity: 1,
  });
  expect(pushFrames(-1, 30)[10].transform).toBe('translate3d(-3%, 0, 0)');
});

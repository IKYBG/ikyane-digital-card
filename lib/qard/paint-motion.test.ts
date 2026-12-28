import { afterEach, expect, it, vi } from 'vitest';
import { playAfterLayout } from './paint-motion';

afterEach(() => vi.unstubAllGlobals());
it.each(['paused', 'idle', 'finished'])(
  'starts a %s animation only if still awaiting its first frame',
  (state) => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) =>
      frames.push(fn),
    );
    const animation = {
      play: vi.fn(),
      pause: vi.fn(),
      currentTime: 91,
      playState: 'running',
    };
    playAfterLayout(animation as unknown as Animation);
    expect(animation.pause).toHaveBeenCalledOnce();
    expect(animation.currentTime).toBe(0);
    expect(animation.play).not.toHaveBeenCalled();
    animation.playState = state;
    frames[0](200);
    expect(animation.play).toHaveBeenCalledTimes(state === 'paused' ? 1 : 0);
  },
);

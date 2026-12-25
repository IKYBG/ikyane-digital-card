import { afterEach, describe, expect, it, vi } from 'vitest';
import { preparePreviewAssets } from './preview-assets';

afterEach(() => vi.useRealTimers());

describe('complete preview assets', () => {
  it('does not open a bare card while its selected motif is still loading', async () => {
    let finish!: () => void;
    const motif = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const opened = vi.fn();
    const pending = preparePreviewAssets(
      Promise.resolve('card'),
      motif,
      Promise.resolve(null),
    ).then(opened);
    await Promise.resolve();
    await Promise.resolve();
    expect(opened).not.toHaveBeenCalled();
    finish();
    await pending;
    expect(opened).toHaveBeenCalledWith({
      Component: 'card',
      initialColour: null,
    });
  });

  it('keeps the resolved palette together with the geometry on first paint', async () => {
    const colour = { hue: 30, saturation: 0.4, lightness: 0.5 };
    await expect(
      preparePreviewAssets(
        Promise.resolve('card'),
        Promise.resolve(),
        Promise.resolve(colour),
      ),
    ).resolves.toEqual({ Component: 'card', initialColour: colour });
  });

  it('allows a retry when geometry fails instead of opening an incomplete card', async () => {
    await expect(
      preparePreviewAssets(
        Promise.resolve('card'),
        Promise.reject(new Error('offline')),
        Promise.resolve(null),
      ),
    ).rejects.toThrow('offline');
  });

  it('bounds a stalled request and clears its timer after a successful retry', async () => {
    vi.useFakeTimers();
    const pending = preparePreviewAssets(
      Promise.resolve('card'),
      new Promise(() => {}),
      Promise.resolve(null),
    );
    const rejected = expect(pending).rejects.toThrow('Preview unavailable');
    await vi.advanceTimersByTimeAsync(8000);
    await rejected;
    await preparePreviewAssets(
      Promise.resolve('card'),
      Promise.resolve(),
      Promise.resolve(null),
    );
    expect(vi.getTimerCount()).toBe(0);
  });
});

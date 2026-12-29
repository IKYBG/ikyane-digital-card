import { expect, it, vi } from 'vitest';
import { finishPalette, uploadMessages } from './UploadProgress';

function palette(animation?: Partial<Animation>) {
  return {
    ownerDocument: { hidden: false },
    lastElementChild: { getAnimations: () => (animation ? [animation] : []) },
  } as unknown as HTMLElement;
}

it('keeps the palette until the final sample settles on a fast save', async () => {
  let settle!: () => void;
  const finished = new Promise<Animation>((resolve) => {
    settle = () => resolve({} as Animation);
  });
  const close = vi.fn();
  const result = finishPalette(
    palette({ playState: 'running', finished }),
  ).then(close);
  await Promise.resolve();
  expect(close).not.toHaveBeenCalled();
  settle();
  await result;
  expect(close).toHaveBeenCalledOnce();
});

it('skips completed or reduced motion and never blocks on a suspended swatch', async () => {
  vi.useFakeTimers();
  try {
    await finishPalette(palette());
    await finishPalette(palette({ playState: 'finished' }));
    expect(vi.getTimerCount()).toBe(0);
    const stalled = finishPalette(
      palette({
        playState: 'running',
        finished: new Promise<Animation>(() => {}),
      }),
    );
    await vi.advanceTimersByTimeAsync(900);
    await expect(stalled).resolves.toBeUndefined();
  } finally {
    vi.useRealTimers();
  }
});

it('varies the opening and preserves real image dimensions and palette details', () => {
  const sequences = [0, 1, 2].map((variant) =>
    uploadMessages(
      {
        phase: 'send',
        variant,
        swatches: ['#624531'],
        dimensions: '783 × 540 px',
      },
      false,
      true,
    ),
  );
  expect(new Set(sequences.map((sequence) => sequence[0])).size).toBe(3);
  for (const sequence of sequences) {
    expect(sequence[0]).toMatch(/couleurs|teintes|palette/);

    expect(sequence.join(' ')).toContain('783 × 540 px');
    expect(sequence.join(' ')).toContain('teinte dominante');
    expect(sequence.join(' ')).not.toContain('Image reçue');
  }
});
it('does not announce palette work or resizing on a GIF, an avatar or a missing colour sample', () => {
  for (const [animated, banner] of [
    [true, true],
    [false, false],
    [false, true],
  ]) {
    const sequence = uploadMessages(
      { phase: 'save', variant: 1 },
      animated,
      banner,
    );
    expect(sequence.join(' ')).not.toMatch(/teinte|palette|pixel|fond/);
    expect(sequence.at(-1)).toContain('Image reçue');
  }
});

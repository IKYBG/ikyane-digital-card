import { expect, it } from 'vitest';
import { uploadMessages } from './UploadProgress';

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

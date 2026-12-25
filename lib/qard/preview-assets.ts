import type { BannerColour } from './banner-palette';

/** A preview opens with its selected geometry and palette, or offers a retry.
 * A stalled download must never leave the trigger busy indefinitely. */
export async function preparePreviewAssets<T>(
  component: Promise<T>,
  motif: Promise<unknown>,
  colour: Promise<BannerColour | null>,
  budget = 8000,
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const [Component, , initialColour] = await Promise.race([
      Promise.all([component, motif, colour]),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('Preview unavailable')),
          budget,
        );
      }),
    ]);
    return { Component, initialColour };
  } finally {
    clearTimeout(timer);
  }
}

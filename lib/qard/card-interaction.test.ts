import { describe, expect, it } from 'vitest';
import { cardTilt, slideProgress, blocksCardGesture } from './card-interaction';

describe('card input geometry', () => {
  it('allows tilt inside a preview dialog but isolates contact-sheet portals and controls', () => {
    const container = {} as Element;
    const target = (contains: boolean, control: boolean) =>
      ({
        closest: (selector: string) =>
          selector === 'dialog'
            ? { contains: () => contains }
            : control
              ? {}
              : null,
      }) as unknown as Element;
    expect(blocksCardGesture(target(true, false), container)).toBe(false);
    expect(blocksCardGesture(target(false, false), container)).toBe(true);
    expect(blocksCardGesture(target(true, true), container)).toBe(true);
  });
  it('keeps sliding within the measured track, including narrow/resized previews', () => {
    expect(slideProgress(-100, 240)).toBe(0);
    expect(slideProgress(120, 240)).toBe(0.5);
    expect(slideProgress(500, 240)).toBe(1);
    expect(slideProgress(50, 0)).toBe(1);
  });
  it('tilts from the stable container instead of chasing its transformed bounds', () => {
    expect(cardTilt(200, 300, 400, 600)).toEqual({ rotateX: -0, rotateY: 0 });
    expect(cardTilt(400, 0, 400, 600)).toEqual({ rotateX: 7, rotateY: 9 });
    expect(cardTilt(-500, 900, 400, 600)).toEqual({ rotateX: -7, rotateY: -9 });
  });
  it('limits touch tilt to protect scrolling and contact targets', () => {
    expect(cardTilt(1000, -1000, 300, 600, true)).toEqual({
      rotateX: 3,
      rotateY: 3,
    });
    expect(Object.values(cardTilt(0, 0, 0, 0)).every(Number.isFinite)).toBe(
      true,
    );
  });
});

import { describe, expect, it } from 'vitest';
import {
  cardTilt,
  slideProgress,
  blocksCardGesture,
  cardTurnGesture,
} from './card-interaction';

describe('card input geometry', () => {
  it('distinguishes finger jitter, flicks, deliberate swipes and scrolling', () => {
    expect(cardTurnGesture(3, -6, 90, 6)).toBe('tap');
    expect(cardTurnGesture(-30, 2, 55, 30)).toBe('left');
    expect(cardTurnGesture(30, 2, 360, 30)).toBeNull();
    expect(cardTurnGesture(72, 10, 620, 79)).toBe('right');
    expect(cardTurnGesture(-64, 82, 130, 82)).toBeNull();
  });
  it('cancels a swipe when the finger retreats before release', () => {
    expect(cardTurnGesture(0, 0, 420, 120)).toBeNull();
    expect(cardTurnGesture(-68, 0, 410, 110)).toBeNull();
  });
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

import type { OrnamentId } from './ornaments';

// Subpixel compositor motion keeps the polished frame alive without rerasterizing
// thousands of curve points and their static lighting every animation frame.
export const ornamentGestures: Record<
  Exclude<OrnamentId, 'none'>,
  { period: number; pivot: string; drift: string }
> = {
  flame: { period: 10, pivot: '20% 80%', drift: '.4px -.5px' },
  aster: { period: 14, pivot: '50% 50%', drift: '.2px -.3px' },
  spark: { period: 12, pivot: '50% 80%', drift: '-.3px .3px' },
  stellar: { period: 15, pivot: '50% 50%', drift: '.2px -.3px' },
  silk: { period: 13, pivot: '80% 20%', drift: '.4px -.4px' },
  lace: { period: 15, pivot: '50% 50%', drift: '-.2px .3px' },
  branch: { period: 14, pivot: '50% 90%', drift: '.4px -.3px' },
  scroll: { period: 13, pivot: '50% 50%', drift: '-.4px .3px' },
  orbit: { period: 15, pivot: '50% 50%', drift: '.3px -.3px' },
  ribbon: { period: 12, pivot: '20% 80%', drift: '.4px -.5px' },
  roots: { period: 15, pivot: '50% 90%', drift: '-.3px .3px' },
  weave: { period: 14, pivot: '50% 50%', drift: '.3px -.3px' },
};

import { expect, it } from 'vitest';
import { homeChoice } from './HomeSelection';

it('restores both card choices only for their owner after leaving the workspace', () => {
  const saved = { owner: 'a', face: 'back', tab: 'services' } as const;
  expect(homeChoice(saved, 'a')).toMatchObject({
    face: 'back',
    tab: 'services',
  });
  expect(homeChoice(saved, 'b')).toEqual({ face: 'front', tab: 'profile' });
  expect(homeChoice(null, 'a')).toEqual({ face: 'front', tab: 'profile' });
});

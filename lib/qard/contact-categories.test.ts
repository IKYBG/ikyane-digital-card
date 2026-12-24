import { expect, it } from 'vitest';
import {
  contactCategory,
  contactPageSize,
  platformGroups,
} from './contact-categories';
import { platformLabels } from './social';

it('exposes every supported platform exactly once in the catalog', () => {
  const platforms = platformGroups.flatMap((group) => group.platforms);
  expect([...platforms].sort()).toEqual(Object.keys(platformLabels).sort());
  expect(new Set(platforms).size).toBe(platforms.length);
});
it('separates direct destinations and custom web links from networks', () => {
  for (const p of ['email', 'phone', 'whatsapp'])
    expect(contactCategory(p)).toBe('direct');
  for (const p of ['website', 'custom']) expect(contactCategory(p)).toBe('web');
  for (const p of ['instagram', 'discord', 'github', 'telegram', 'unknown'])
    expect(contactCategory(p)).toBe('networks');
});
it('keeps rows touchable and bounds each page by the available height', () => {
  for (const height of [52, 103, 156, 208, 260, 400]) {
    const size = contactPageSize(height);
    expect(size * 52).toBeLessThanOrEqual(height);
    expect(size).toBeLessThanOrEqual(5);
  }
  expect(contactPageSize(0)).toBe(1);
});

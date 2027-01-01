import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { QardData } from '@/types/database';
import { SERVICE_LIMIT } from '@/lib/qard/services';
import { starterBanners, withBanner } from './banners';
import { serviceStep } from './first-steps';
import { completedSteps } from './FirstSteps';
import { themeFields } from '@/lib/qard/appearance';

function account() {
  return {
    profile: { id: 'owner', published: false, banner_url: null },
    appearance: {
      theme: 'midnight-glass',
      show_banner: true,
      ornament: 'stellar',
    },
    links: [],
    services: { items: [], visible: true, revision: 0 },
  } as unknown as QardData;
}

describe('À mon rythme', () => {
  it('does not count default settings, even if the default resolves to dark', () => {
    expect(completedSteps(account())).toEqual({
      link: false,
      theme: false,
      banner: false,
      service: false,
    });
  });
  it('counts contacts from signup once, including existing public details', () => {
    const data = account();
    data.profile.website = 'https://example.org';
    expect(completedSteps(data).link).toBe(true);
    data.links = [
      {
        id: 'one',
        platform: 'website',
        url: 'https://example.org',
        enabled: false,
      },
    ] as QardData['links'];
    expect(completedSteps(data).link).toBe(false);
    data.links.push({ ...data.links[0], id: 'two', enabled: true });
    expect(completedSteps(data).link).toBe(true);
    data.links[1].url = 'broken';
    expect(completedSteps(data).link).toBe(false);
  });
  it('does not mark hidden content as displayed or mix progress between accounts', () => {
    const data = account();
    data.profile.banner_url = '/photo.webp';
    data.appearance.show_banner = false;
    data.services = {
      visible: false,
      revision: 1,
      items: [{ enabled: true }],
    } as QardData['services'];
    expect(completedSteps(data)).toMatchObject({
      banner: false,
      service: false,
    });
    data.appearance.show_banner = true;
    data.services!.visible = true;
    expect(completedSteps(data)).toMatchObject({ banner: true, service: true });
    data.services!.items[0].enabled = false;
    expect(completedSteps(data).service).toBe(false);
    expect(completedSteps(account()).banner).toBe(false);
  });
  it.each(['qard-light', 'qard-dark'] as const)(
    'counts explicit %s without changing visibility or frame',
    (theme) => {
      const data = account();
      data.appearance = { ...data.appearance, ...themeFields(theme) };
      expect(completedSteps(data).theme).toBe(true);
      expect(data.appearance.ornament).toBe('stellar');
      expect(data.profile.published).toBe(false);
      expect(themeFields(theme)).not.toHaveProperty('show_banner');
    },
  );
});

describe('Guide shortcuts', () => {
  it('only offers a new service when it can be shown and there is room', () => {
    const catalog = account().services!;
    expect(serviceStep(undefined)).toBe('service');
    expect(serviceStep(catalog)).toBe('service');
    expect(serviceStep({ ...catalog, visible: false })).toBe('manage');
    catalog.items = Array.from(
      { length: SERVICE_LIMIT - 1 },
      () => ({ enabled: false }) as (typeof catalog.items)[number],
    );
    const opening = serviceStep(catalog);
    catalog.items.push(catalog.items[0]);
    expect(opening).toBe('service');
    expect(serviceStep(catalog)).toBe('manage');
  });

  it.each(starterBanners)(
    'ships %s as a usable local banner without requiring a service or publication',
    (_, url) => {
      expect(url).toMatch(/^\/design\//);
      const bytes = readFileSync('public' + url);
      expect(bytes.toString('ascii', 8, 12)).toBe('WEBP');
      const data = account();
      data.appearance.show_banner = false;
      const preview = withBanner(data, url);
      expect(preview.profile.banner_url).toBe(url);
      expect(preview.appearance.show_banner).toBe(true);
      expect(preview.profile.published).toBe(false);
      expect(preview.appearance.ornament).toEqual(data.appearance.ornament);
      expect(data.profile.banner_url).toBeNull();
      expect(data.appearance.show_banner).toBe(false);
      expect(completedSteps(preview)).toMatchObject({
        banner: true,
        service: false,
      });
      expect(data.profile.published).toBe(false);
    },
  );
});

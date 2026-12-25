import { describe, it, expect } from 'vitest';
import type { Profile, SocialLink } from '@/types/database';
import { managedContacts, publicContacts } from './contacts';
import { createVCard } from './vcard';
import { contactUrlError, normalizePhone, normalizeSocialUrl } from './social';
import { socialLinkSchema } from './validation';
const profile = {
  id: 'p',
  display_name: 'Camille',
  email_public: 'camille@example.com',
  phone_public: '+33612345678',
  website: 'https://example.com',
} as Profile;
const email = {
  id: 'e',
  platform: 'email',
  url: 'mailto:camille@example.com',
  enabled: false,
} as SocialLink;
describe('one contact projection', () => {
  it('respects explicit masking even when the profile still has the same coordinate', () => {
    expect(
      publicContacts(profile, [email]).map((link) => link.platform),
    ).toEqual(['phone', 'website']);
    const card = createVCard(profile, [email]);
    expect(card).not.toContain('camille@example.com');
    expect(card).toContain('TEL;TYPE=CELL:+33612345678');
  });
  it('keeps hidden and invalid entries editable, without counting or publishing them', () => {
    const invalid = {
      ...email,
      id: 'invalid',
      platform: 'discord',
      enabled: true,
      url: 'https://camille.studio',
    };
    expect(managedContacts(profile, [email, invalid])).toHaveLength(4);
    expect(publicContacts(profile, [email, invalid])).toHaveLength(2);
    expect(createVCard(profile, [email, invalid])).not.toContain(
      'camille.studio',
    );
  });
  it('does not republish a legacy value behind an invalid explicit entry', () => {
    expect(
      publicContacts(profile, [
        { ...email, enabled: true, url: 'mailto:abc' },
      ]).some((link) => link.platform === 'email'),
    ).toBe(false);
  });
  it('projects inherited coordinates into the editable list exactly once', () => {
    const managed = managedContacts(profile, []);
    expect(managed).toHaveLength(3);
    expect(managedContacts(profile, managed)).toHaveLength(3);
  });
});
describe('contact input validation', () => {
  it.each(['abc', '@', '+0', '+33', '06abc123456', 'mailto:test'])(
    'rejects invalid numbers: %s',
    (value) => {
      expect(normalizePhone(value, 'FR')).toBeNull();
    },
  );
  it('normalizes French national numbers only with an explicit France choice', () => {
    expect(normalizePhone('06 12 34 56 78')).toBeNull();
    expect(normalizePhone('06 12 34 56 78', 'FR')).toBe('+33612345678');
    expect(normalizePhone('0033 6 12 34 56 78')).toBe('+33612345678');
    expect(normalizePhone('+1 (202) 555-0123')).toBe('+12025550123');
    expect(
      normalizeSocialUrl('whatsapp', normalizePhone('06 12 34 56 78', 'FR')!),
    ).toBe('https://wa.me/33612345678');
  });
  it.each([
    ['instagram', '@'],
    ['phone', 'abc'],
    ['email', 'abc'],
    ['discord', 'camille'],
    ['whatsapp', '0612345678'],
  ])('rejects unusable %s destinations', (platform, value) => {
    expect(
      contactUrlError(platform, normalizeSocialUrl(platform, value)),
    ).not.toBeNull();
    expect(
      socialLinkSchema.safeParse({
        platform,
        url: normalizeSocialUrl(platform, value),
        username: value,
        label: '',
        enabled: true,
      }).success,
    ).toBe(false);
  });
  it('does not accept an unrelated domain or embedded credentials for a social platform', () => {
    expect(
      contactUrlError('instagram', 'https://evil.example/camille'),
    ).not.toBeNull();
    expect(
      contactUrlError('website', 'https://user:password@example.com'),
    ).not.toBeNull();
    expect(
      contactUrlError('instagram', 'https://www.instagram.com/camille/'),
    ).toBeNull();
  });
});

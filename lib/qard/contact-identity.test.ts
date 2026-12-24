import { expect, it } from 'vitest';
import { sameContact } from './contact-identity';
it('recognizes the same Instagram account but permits a second account', () => {
  expect(
    sameContact(
      'instagram',
      'https://www.instagram.com/Camille/?igsh=x',
      'instagram',
      'https://instagram.com/camille',
    ),
  ).toBe(true);
  expect(
    sameContact(
      'instagram',
      'https://instagram.com/camille',
      'instagram',
      'https://instagram.com/camille.pro',
    ),
  ).toBe(false);
});
it('keeps meaningful web paths and queries distinct', () => {
  expect(
    sameContact(
      'website',
      'https://example.com/A',
      'website',
      'https://example.com/a',
    ),
  ).toBe(false);
  expect(
    sameContact(
      'website',
      'https://example.com/?page=1',
      'website',
      'https://example.com/?page=2',
    ),
  ).toBe(false);
});
it('does not confuse platforms and recognizes email case', () => {
  expect(
    sameContact(
      'email',
      'mailto:Camille@example.com',
      'email',
      'mailto:camille@example.com',
    ),
  ).toBe(true);
  expect(
    sameContact(
      'website',
      'https://instagram.com/camille',
      'instagram',
      'https://instagram.com/camille',
    ),
  ).toBe(false);
});

import { describe, it, expect } from 'vitest';
import { friendCommand } from './friends';
import { getPublicProfileUrl } from './url';

describe('private friend commands', () => {
  it.each([
    'marie_92',
    ' @Marie_92 ',
    getPublicProfileUrl('Marie_92') + '?qr=1#contact',
  ])('accepts a known identifier %s', (slug) => {
    expect(friendCommand.parse({ action: 'invite', slug })).toEqual({
      action: 'invite',
      slug: 'marie_92',
    });
  });
  it.each([
    '',
    '@',
    'Jean Dupont',
    'https://example.org/u/lucas',
    getPublicProfileUrl('lucas') + '/edit',
    'dashboard',
  ])('rejects invalid addresses %s', (slug) => {
    expect(friendCommand.safeParse({ action: 'invite', slug }).success).toBe(
      false,
    );
  });
  it.each([
    { action: 'list', p_user: 'other' },
    { action: 'enable', profileId: 'other' },
    { action: 'accept', id: '@marie' },
    { action: 'card', slug: 'marie' },
    { action: 'enable', sharing: true },
    { action: 'accepted' },
  ])('rejects untrusted commands %j', (command) => {
    expect(friendCommand.safeParse(command).success).toBe(false);
  });
});

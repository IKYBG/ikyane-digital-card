import { expect, it } from 'vitest';
import {
  cardContacts,
  cardContactCapacity,
  type CardContact,
} from './card-contacts';

const link = (
  id: string,
  platform = 'instagram',
  url = 'https://instagram.com/camille',
) => ({ id, platform, url, label: null, username: id }) as CardContact;

it('keeps every valid destination exactly once in the card, in its configured order', () => {
  const links = [
    link('a'),
    link('b', 'website', 'https://example.com'),
    link('c'),
    link('d', 'email', 'mailto:camille@example.com'),
  ];
  const view = cardContacts(links);
  expect(view.featured.map((item) => item.id)).toEqual(['a', 'b']);
  expect(view.shortcuts.map((item) => item.id)).toEqual(['c', 'd']);
  expect(
    new Set([...view.featured, ...view.shortcuts].map((item) => item.id)).size,
  ).toBe(links.length);
  expect(view.networks.map((item) => item.id)).toEqual(['a', 'b', 'c']);
  expect(view.direct.map((item) => item.id)).toEqual(['d']);
});

it('supports direct-only cards, repeated accounts and a compact frame without losing links', () => {
  const links = [
    link('a', 'email', 'mailto:a@example.com'),
    link('b', 'email', 'mailto:b@example.com'),
    link('c', 'phone', 'tel:+33612345678'),
  ];
  expect(cardContacts(links).featured.map((item) => item.id)).toEqual([
    'a',
    'b',
  ]);
  expect(cardContacts(links).shortcuts.map((item) => item.id)).toEqual(['c']);
  expect(cardContacts(links, 0).shortcuts).toEqual(links);
  expect(cardContacts(links).direct).toEqual(links);
});

it('never promotes an invalid destination and handles an empty public card', () => {
  expect(
    cardContacts([link('bad', 'custom', 'javascript:alert(1)')]).all,
  ).toEqual([]);
  expect(cardContacts([]).featured).toEqual([]);
});

it('uses fewer featured links on short canvases while retaining full-size shortcut targets', () => {
  expect(cardContactCapacity(150)).toEqual({ featured: 0, shortcuts: 4 });
  expect(cardContactCapacity(174)).toEqual({ featured: 1, shortcuts: 4 });
  expect(cardContactCapacity(210)).toEqual({ featured: 1, shortcuts: 4 });
  expect(cardContactCapacity(257)).toEqual({ featured: 2, shortcuts: 4 });
  expect(cardContactCapacity(266)).toEqual({ featured: 2, shortcuts: 4 });
  expect(cardContactCapacity(350)).toEqual({ featured: 2, shortcuts: 8 });
});

it('keeps a short list together with breathable row spacing, reserving paging space for long lists', () => {
  expect(cardContactCapacity(266, 7)).toEqual({ featured: 2, shortcuts: 8 });
  expect(cardContactCapacity(266, 20)).toEqual({ featured: 2, shortcuts: 4 });
  expect(cardContactCapacity(210, 7)).toEqual({ featured: 1, shortcuts: 8 });
  expect(cardContactCapacity(150, 7)).toEqual({ featured: 0, shortcuts: 8 });
});

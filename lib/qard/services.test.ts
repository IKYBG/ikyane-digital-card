import { describe, expect, it } from 'vitest';
import {
  validServiceAmount,
  serviceInput,
  saveInput,
  servicePrice,
  visibleServices,
  emptyCatalog,
  reorderServices,
  type Service,
  SERVICE_LIMIT,
} from './services';

const one: Service = {
  id: crypto.randomUUID(),
  photo: crypto.randomUUID(),
  enabled: true,
  kind: 'quote',
  price: '',
  title: 'Portrait',
  info: '',
};
const two: Service = {
  ...one,
  id: crypto.randomUUID(),
  photo: crypto.randomUUID(),
  enabled: false,
};
const catalog = { ...emptyCatalog, items: [one, two] };

describe('Mes services', () => {
  it('exposes only enabled services and respects the global switch', () => {
    expect(visibleServices()).toEqual([]);
    expect(visibleServices(catalog)).toEqual([one]);
    expect(visibleServices({ ...catalog, visible: false })).toEqual([]);
  });
  it('reorders without mutating the saved snapshot and ignores missing drop targets', () => {
    expect(reorderServices(catalog.items, 1, 0)).toEqual([two, one]);
    expect(reorderServices(catalog.items, 0, -1)).toBe(catalog.items);
    expect(catalog.items[0]).toBe(one);
  });
  it('allows one incoming picture and rejects duplicates and unexpected fields', () => {
    expect(
      saveInput.safeParse({ ...catalog, items: [one, { ...two, photo: null }] })
        .success,
    ).toBe(true);
    for (const items of [
      [one, one],
      [one, { ...two, photo: one.photo }],
      [{ ...one, callback: 'fake' }],
      [
        { ...one, photo: null },
        { ...two, photo: null },
      ],
      Array.from({ length: SERVICE_LIMIT + 1 }, () => ({
        ...one,
        id: crypto.randomUUID(),
        photo: crypto.randomUUID(),
      })),
    ]) {
      expect(saveInput.safeParse({ ...catalog, items }).success).toBe(false);
    }
  });
  it.each([
    { price: '10' },
    { title: '   ' },
    { photo: '/other/file' },
    { kind: 'fixed', price: '-5' },
    { kind: 'from', price: '1.234' },
    { info: 'x'.repeat(211) },
  ])('validates %o', (change) => {
    expect(
      saveInput.safeParse({ ...catalog, items: [{ ...one, ...change }] })
        .success,
    ).toBe(false);
  });
  it('accepts both decimal separators and displays French prices', () => {
    expect(servicePrice(one)).toBe('Sur devis');
    expect(servicePrice({ kind: 'from', price: '14,99' })).toBe('Dès 14,99 €');
    expect(servicePrice({ kind: 'fixed', price: '14.99' })).toBe('14,99 €');
  });
});

it('matches the service editor to stored prices and never stores a hidden quote amount', () => {
  for (const amount of [
    '0',
    '150',
    '12,99',
    '99.90',
    '',
    '20x',
    '1.345',
    '10000000',
  ]) {
    const draft = { ...one, kind: 'fixed', price: amount };
    expect(serviceInput.safeParse(draft).success).toBe(
      validServiceAmount(amount),
    );
    expect(serviceInput.safeParse({ ...draft, kind: 'quote' }).success).toBe(
      amount === '',
    );
  }
});

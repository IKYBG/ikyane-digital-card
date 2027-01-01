import { SERVICE_LIMIT, type Catalog } from '@/lib/qard/services';

// These are part of Qard. Keep their stable public paths rather than
// sending a second copy of the image to the owner's storage bucket.
export const starterBanners = [
  ['Argile', '/design/eventail/argile.webp'],
  ['Scène', '/design/eventail/concert.webp'],
  ['Prairie', '/design/eventail/samourai.webp'],
  ['Ombres', '/design/qard-shadows-home-landscape.webp'],
] as const;

export function serviceStep(catalog?: Catalog) {
  return catalog && (!catalog.visible || catalog.items.length >= SERVICE_LIMIT)
    ? 'manage'
    : 'service';
}

import type { QardData } from '@/types/database';

// These are part of Qard. Keep their stable public paths rather than
// sending a second copy of the image to the owner's storage bucket.
export const starterBanners = [
  ['Argile', '/design/eventail/argile.webp'],
  ['Scène', '/design/eventail/concert.webp'],
  ['Prairie', '/design/eventail/samourai.webp'],
  ['Ombres', '/design/qard-shadows-home-landscape.webp'],
] as const;

// Preview exactly the same change that saving the banner will make.
export function withBanner(data: QardData, url: string): QardData {
  return {
    ...data,
    profile: { ...data.profile, banner_url: url },
    appearance: { ...data.appearance, show_banner: true },
  };
}

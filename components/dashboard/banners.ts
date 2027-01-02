import type { QardData } from '@/types/database';

// These are part of Qard. Keep their stable public paths rather than
// sending a second copy of the image to the owner's storage bucket.
export const starterBanners = [
  ['Améthyste', '/design/bannieres/amethyste.webp'],
  ['Jade', '/design/bannieres/jade.webp'],
  ['Citrine', '/design/bannieres/citrine.webp'],
  ['Corail', '/design/bannieres/corail.webp'],
] as const;

// Preview exactly the same change that saving the banner will make.
export function withBanner(data: QardData, url: string): QardData {
  return {
    ...data,
    profile: { ...data.profile, banner_url: url },
    appearance: { ...data.appearance, show_banner: true },
  };
}

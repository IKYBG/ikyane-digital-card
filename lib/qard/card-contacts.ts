import type { SocialLink } from '@/types/database';
import { isSafePublicUrl } from './social';

export type CardContact = Pick<
  SocialLink,
  'id' | 'platform' | 'label' | 'url' | 'username'
>;

/** Input is the public projection, never the owner's unfiltered link list. */
export function cardContacts(links: CardContact[], featuredCount = 2) {
  const all = links.filter((link) => isSafePublicUrl(link.platform, link.url));
  const direct = all.filter((link) =>
    ['phone', 'email'].includes(link.platform),
  );
  const networks = all.filter(
    (link) => !['phone', 'email'].includes(link.platform),
  );
  const featured = (networks.length ? networks : direct).slice(
    0,
    featuredCount,
  );
  const featuredIds = new Set(featured.map((link) => link.id));
  return {
    all,
    featured,
    shortcuts: all.filter((link) => !featuredIds.has(link.id)),
    networks,
    direct,
  };
}

/** Reserve readable featured rows and touch targets before adding more tiles. */
export function cardContactCapacity(height: number) {
  const featured = height >= 242 ? 2 : height >= 174 ? 1 : 0;
  // Heading 36px + pager 28px; two 44px rows separated by 6px.
  const rows = height - featured * 50 - 64 >= 94 ? 2 : 1;
  return { featured, shortcuts: rows * 4 };
}

import { contactCategory } from './contact-categories';
import { platformLabels } from './social';
import type { SocialLink } from '@/types/database';
export const editorPlatforms = [
  'instagram',
  'snapchat',
  'tiktok',
  'linkedin',
  'youtube',
  'whatsapp',
  'discord',
  'email',
  'github',
  'phone',
  'website',
  'twitch',
  'reddit',
  'telegram',
  'spotify',
  'x',
  'facebook',
  'custom',
] as const;
export type PlatformFilter = 'all' | 'networks' | 'contact';
export function findEditorPlatforms(
  query: string,
  filter: PlatformFilter = 'all',
) {
  const search = query.trim().toLocaleLowerCase('fr');
  return editorPlatforms.filter(
    (platform) =>
      (filter === 'all' ||
        (filter === 'networks'
          ? contactCategory(platform) === 'networks'
          : contactCategory(platform) !== 'networks')) &&
      `${platform} ${platformLabels[platform]}`
        .toLocaleLowerCase('fr')
        .includes(search),
  );
}
export function overviewLinks(
  links: SocialLink[],
  newestId: string | null,
  expanded: boolean,
) {
  const latest = newestId && links.find((link) => link.id === newestId);
  const ordered = latest
    ? [latest, ...links.filter((link) => link.id !== newestId)]
    : links;
  return expanded ? ordered : ordered.slice(0, 4);
}

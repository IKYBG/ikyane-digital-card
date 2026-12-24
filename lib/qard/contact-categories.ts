export const contactCategories = [
  { id: 'networks', label: 'Réseaux' },
  { id: 'direct', label: 'Direct' },
  { id: 'web', label: 'Web' },
] as const;
export type ContactCategory = (typeof contactCategories)[number]['id'];

export function contactCategory(platform: string): ContactCategory {
  if (['email', 'phone', 'whatsapp'].includes(platform)) return 'direct';
  if (['website', 'custom'].includes(platform)) return 'web';
  return 'networks';
}

export const platformGroups = [
  {
    label: 'Réseaux sociaux',
    platforms: ['instagram', 'snapchat', 'tiktok', 'linkedin'],
  },
  {
    label: 'Communautés & création',
    platforms: [
      'discord',
      'github',
      'youtube',
      'twitch',
      'reddit',
      'telegram',
      'spotify',
      'x',
    ],
  },
  {
    label: 'Contact direct',
    platforms: ['email', 'phone', 'whatsapp', 'website'],
  },
  {
    label: 'Autres plateformes',
    platforms: ['facebook', 'custom'],
    extra: true,
  },
];

export function contactPageSize(height: number) {
  return Math.max(1, Math.min(5, Math.floor(height / 52)));
}

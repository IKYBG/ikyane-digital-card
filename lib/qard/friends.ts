import { z } from 'zod';
import { slugSchema } from './validation';
import { getPublicProfileUrl } from './url';

export type Friend = {
  id: string;
  name: string | null;
  slug: string | null;
  avatar: string | null;
  status: 'received' | 'sent' | 'accepted' | 'blocked';
  available: boolean;
};
export type Friends = {
  published: boolean;
  sharing: boolean;
  people: Friend[];
};
export const friendErrors = {
  profile: 'Votre profil est introuvable. Reconnectez-vous.',
  hidden: 'Publiez votre carte pour utiliser cette option.',
  missing:
    'Invitation impossible. Vérifiez l’identifiant et demandez à votre ami si sa carte est en ligne.',
  self: 'C’est votre carte. Indiquez celle de votre ami.',
  exists: 'Une invitation ou une amitié existe déjà. Consultez votre liste.',
  stale: 'Cette demande a changé. Votre liste va être actualisée.',
  unavailable: 'Cette carte n’est plus disponible dans Amis.',
  invalid: 'Vérifiez votre saisie et réessayez.',
};
export type FriendResult =
  | (Friends & { invitation?: string })
  | { slug: string; profileId: string }
  | { error: keyof typeof friendErrors };

export function friendSlug(input: string) {
  const value = input.trim();
  if (!value.includes('/')) return value.replace(/^@/, '');
  try {
    const url = new URL(value.includes('://') ? value : 'https://' + value);
    if (
      url.origin !== new URL(getPublicProfileUrl('')).origin ||
      url.username ||
      url.password
    )
      return '';
    return /^\/u\/([^/]+)\/?$/.exec(url.pathname)?.[1] ?? '';
  } catch {
    return '';
  }
}
export const friendCommand = z.discriminatedUnion('action', [
  z.strictObject({ action: z.enum(['list', 'enable', 'disable']) }),
  z.strictObject({
    action: z.literal('invite'),
    slug: z.string().max(512).transform(friendSlug).pipe(slugSchema),
  }),
  z.strictObject({
    action: z.enum([
      'card',
      'accept',
      'decline',
      'cancel',
      'remove',
      'block',
      'unblock',
    ]),
    id: z.uuid(),
  }),
]);
export type FriendCommand = z.input<typeof friendCommand>;

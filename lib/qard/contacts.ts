import type { Profile, SocialLink } from '@/types/database';
import { isSafePublicUrl, normalizeSocialUrl } from './social';

export const legacyFields = {
  email: 'email_public',
  phone: 'phone_public',
  website: 'website',
} as const;
export function isInherited(link: SocialLink) {
  return link.id.startsWith('profile-');
}
/** An explicit platform entry, including a hidden or invalid one, overrides the
 * legacy coordinate. Hiding must never cause the fallback to republish it. */
export function managedContacts(
  profile: Profile,
  links: SocialLink[],
): SocialLink[] {
  const result = [...links];
  for (const [platform, field] of Object.entries(legacyFields)) {
    const value = profile[field as keyof typeof profile];
    if (
      typeof value !== 'string' ||
      !value.trim() ||
      links.some((link) => link.platform === platform)
    )
      continue;
    result.push({
      id: `profile-${platform}`,
      profile_id: profile.id,
      platform,
      label: null,
      url: normalizeSocialUrl(platform, value),
      username: value,
      enabled: true,
      position: result.length,
      created_at: profile.created_at,
      updated_at: profile.updated_at,
    });
  }
  return result;
}
export function publicContacts(profile: Profile, links: SocialLink[]) {
  return managedContacts(profile, links).filter(
    (link) => link.enabled && isSafePublicUrl(link.platform, link.url),
  );
}

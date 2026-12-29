import Image from 'next/image';
import type { Profile } from '@/types/database';

export function AccountProfile({ profile }: { profile: Profile }) {
  return (
    <>
      {profile.avatar_url ? (
        <Image
          src={profile.avatar_url}
          alt=""
          loading="eager"
          width={72}
          height={72}
        />
      ) : (
        <span className="q-menu-avatar-fallback">
          {profile.display_name.charAt(0).toUpperCase()}
        </span>
      )}
      <span>
        <strong>{profile.display_name}</strong>
        <small>
          @{profile.slug} ·{' '}
          {profile.published ? 'Qard en ligne' : 'Qard masquée'}
        </small>
      </span>
    </>
  );
}

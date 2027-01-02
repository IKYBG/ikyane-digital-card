import { RowText } from './RowFeedback';
import Image from 'next/image';
import type { Profile } from '@/types/database';

export function AccountProfile({
  profile,
  confirmation,
}: {
  profile: Profile;
  confirmation?: string;
}) {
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
          <RowText mark center message={confirmation}>
            @{profile.slug} ·{' '}
            {profile.published ? 'Qard en ligne' : 'Qard masquée'}
          </RowText>
        </small>
      </span>
    </>
  );
}

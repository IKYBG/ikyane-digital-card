import { Suspense } from 'react';
import { UserRoundPlus } from 'lucide-react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { BannerScene } from './BannerScene';
import type { QardData } from '@/types/database';
import { PublicAnalytics } from './PublicAnalytics';
import { QardLogo } from './QardLogo';
import { QardPreview } from './QardPreview';
import styles from './PublicQard.module.css';

export function PublicQard({ data }: { data: QardData }) {
  return (
    <BannerScene
      banner={data.profile.banner_url}
      className={`public-qard-shell custom-background ${styles.page}`}
    >
      <header className={`public-brand ${styles.brand}`}>
        <QardLogo />
      </header>
      {data.profile.published && (
        <Suspense fallback={null}>
          <FriendShortcut slug={data.profile.slug} />
        </Suspense>
      )}
      <QardPreview data={data} analyticsAttributes publicView />
      <PublicAnalytics slug={data.profile.slug} />
    </BannerScene>
  );
}

// Never hold up a QR visit for the optional signed-in shortcut.
async function FriendShortcut({ slug }: { slug: string }) {
  try {
    const client = await createClient();
    const { data } = await client.auth.getClaims();
    if (!data?.claims.sub) return null;
    const { data: owner } = await client
      .from('qard_profiles')
      .select('slug')
      .eq('user_id', data.claims.sub)
      .maybeSingle();
    if (!owner || owner.slug === slug) return null;
  } catch {
    return null;
  }
  return (
    <Link
      className={styles.connect}
      href={'/dashboard/friends?add=' + encodeURIComponent(slug)}
      prefetch={false}
      aria-label={'Ajouter @' + slug + ' en ami'}
    >
      <UserRoundPlus size={19} />
      Amis
    </Link>
  );
}

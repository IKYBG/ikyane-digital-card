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
      <QardPreview data={data} analyticsAttributes publicView />
      <PublicAnalytics slug={data.profile.slug} />
    </BannerScene>
  );
}

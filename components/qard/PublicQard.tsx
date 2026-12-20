import { BannerScene } from './BannerScene';
import type { QardData } from '@/types/database';
import { PublicAnalytics } from './PublicAnalytics';
import { QardLogo } from './QardLogo';
import { QardPreview } from './QardPreview';

export function PublicQard({ data }: { data: QardData }) {
  return (
    <BannerScene
      banner={data.profile.banner_url}
      className="public-qard-shell custom-background"
    >
      <header className="public-brand">
        <QardLogo />
      </header>
      <QardPreview data={data} analyticsAttributes />
      <PublicAnalytics slug={data.profile.slug} />
    </BannerScene>
  );
}

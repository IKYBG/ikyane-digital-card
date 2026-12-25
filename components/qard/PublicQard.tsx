import type { QardData } from '@/types/database';
import { PublicAnalytics } from './PublicAnalytics';
import { QardPreview } from './QardPreview';
import { BannerBackground } from './BannerBackground';

export function PublicQard({ data }: { data: QardData }) {
  return (
    <div className="public-qard-shell">
      <BannerBackground bannerUrl={data.profile.banner_url} />
      <QardPreview data={data} analyticsAttributes />
      <PublicAnalytics slug={data.profile.slug} />
    </div>
  );
}

import { DashboardOverview } from '@/components/dashboard/DashboardOverview';
import { getCurrentQard } from '@/lib/qard/data';
import { getPublicProfileUrl } from '@/lib/qard/url';
export default async function DashboardPage() {
  const data = await getCurrentQard();
  return (
    <DashboardOverview
      data={data}
      url={getPublicProfileUrl(data.profile.slug)}
    />
  );
}

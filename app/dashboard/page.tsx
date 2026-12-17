import { Suspense } from 'react';
import {
  DashboardMetrics,
  DashboardOverview,
} from '@/components/dashboard/DashboardOverview';
import { getCurrentQard, requireUser } from '@/lib/qard/data';
import { getPublicProfileUrl } from '@/lib/qard/url';

export default async function DashboardPage() {
  const data = await getCurrentQard();
  const url = getPublicProfileUrl(data.profile.slug);
  return (
    <DashboardOverview
      data={data}
      url={url}
      metrics={
        <Suspense fallback={<DashboardMetrics views={null} clicks={null} />}>
          <Metrics profileId={data.profile.id} />
        </Suspense>
      }
    />
  );
}
async function Metrics({ profileId }: { profileId: string }) {
  const { supabase } = await requireUser();
  const sinceDate = new Date();
  sinceDate.setUTCDate(sinceDate.getUTCDate() - 7);
  const since = sinceDate.toISOString();
  const [{ count: views }, { count: clicks }] = await Promise.all([
    supabase
      .from('qard_analytics_events')
      .select('*', { count: 'exact', head: true })
      .eq('profile_id', profileId)
      .eq('event_type', 'profile_view')
      .gte('created_at', since),
    supabase
      .from('qard_analytics_events')
      .select('*', { count: 'exact', head: true })
      .eq('profile_id', profileId)
      .eq('event_type', 'link_click')
      .gte('created_at', since),
  ]);
  return <DashboardMetrics views={views} clicks={clicks} />;
}

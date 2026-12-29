import { getCurrentQard, requireUser } from '@/lib/qard/data';
import { AnalyticsView } from '@/components/dashboard/AnalyticsView';
import { buildAnalytics, type Rollup } from '@/lib/qard/analytics-summary';

export default async function AnalyticsPage() {
  const [{ profile, links }, { supabase }] = await Promise.all([
    getCurrentQard(),
    requireUser(),
  ]);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const since = new Date(today.getTime() - 89 * 86400000);
  // Some profiles have more daily link buckets than one PostgREST response.
  // Stable ordering prevents a day split at a page boundary from losing clicks.
  const rows: Rollup[] = [];
  const pageSize = 1000;
  while (true) {
    const { data, error } = await supabase
      .rpc('qard_analytics_rollup', {
        p_profile_id: profile.id,
        p_since: since.toISOString(),
      })
      .order('event_day')
      .order('event_type')
      .order('social_link_id')
      .range(rows.length, rows.length + pageSize - 1);
    if (error) throw error;
    if (!data?.length) break;
    rows.push(...data);
    if (data.length < pageSize) break;
  }
  return <AnalyticsView reports={buildAnalytics(rows, links, today)} />;
}

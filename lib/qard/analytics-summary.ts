import type { SocialLink } from '@/types/database';
export type Rollup = {
  event_day: string;
  event_type:
    | 'profile_view'
    | 'link_click'
    | 'contact_download'
    | 'qr_download';
  social_link_id: string | null;
  event_count: number;
};

const formatDay = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: 'short',
  timeZone: 'UTC',
});
export function buildAnalytics(
  rows: Rollup[],
  links: Pick<SocialLink, 'id' | 'platform' | 'label'>[],
  today: Date,
) {
  const days = Array.from({ length: 90 }, (_, i) => {
    const date = new Date(today.getTime() - (89 - i) * 86400000);
    return {
      key: date.toISOString().slice(0, 10),
      label: formatDay.format(date),
      views: 0,
      clicks: 0,
    };
  });
  const byDate = new Map(days.map((d) => [d.key, d]));
  for (const r of rows) {
    const d = byDate.get(r.event_day);
    if (!d) continue;
    if (r.event_type === 'profile_view') d.views += Number(r.event_count);
    if (r.event_type === 'link_click') d.clicks += Number(r.event_count);
  }
  function report(period: number) {
    const window = days.slice(-period);
    const clicksByLink = new Map<string, number>();
    let qrDownloads = 0,
      hasEvents = false;
    for (const r of rows) {
      if (r.event_day < window[0].key || !byDate.has(r.event_day)) continue;
      hasEvents = true;
      if (r.event_type === 'qr_download') qrDownloads += Number(r.event_count);
      if (r.event_type === 'link_click' && r.social_link_id)
        clicksByLink.set(
          r.social_link_id,
          (clicksByLink.get(r.social_link_id) ?? 0) + Number(r.event_count),
        );
    }
    return {
      days: window,
      hasEvents,
      qrDownloads,
      views: window.reduce((n, d) => n + d.views, 0),
      clicks: window.reduce((n, d) => n + d.clicks, 0),
      popular: links
        .map(({ id, platform, label }) => ({
          id,
          platform,
          label,
          clicks: clicksByLink.get(id) ?? 0,
        }))
        .sort((a, b) => b.clicks - a.clicks)
        .slice(0, 5),
    };
  }
  return { 7: report(7), 30: report(30), 90: report(90) };
}

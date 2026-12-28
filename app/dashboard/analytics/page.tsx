import { WorkspacePaper } from '@/components/dashboard/WorkspacePaper';
import { ActivityChart } from '@/components/dashboard/ActivityChart';
import { WorkspaceReady } from '@/components/dashboard/WorkspaceStage';
import Link from 'next/link';
import {
  BarChart3,
  Download,
  Eye,
  MousePointerClick,
  TrendingUp,
} from 'lucide-react';
import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { getCurrentQard, requireUser } from '@/lib/qard/data';
import { platformLabels } from '@/lib/qard/social';

type Rollup = {
  event_day: string;
  event_type:
    | 'profile_view'
    | 'link_click'
    | 'contact_download'
    | 'qr_download';
  social_link_id: string | null;
  event_count: number;
};
export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>;
}) {
  const rawPeriod = Number((await searchParams).period ?? 30);
  const period = [7, 30, 90].includes(rawPeriod) ? rawPeriod : 30;
  const { profile, links } = await getCurrentQard();
  const { supabase } = await requireUser();
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - period);
  const { data, error } = await supabase.rpc('qard_analytics_rollup', {
    p_profile_id: profile.id,
    p_since: since.toISOString(),
  });
  if (error) throw error;
  const events = (data ?? []) as Rollup[];
  const count = (type: string) =>
    events
      .filter((item) => item.event_type === type)
      .reduce((total, item) => total + Number(item.event_count), 0);
  const views = count('profile_view');
  const clicks = count('link_click');
  const qrDownloads = count('qr_download');
  const days = Array.from({ length: period }, (_, index) => {
    const date = new Date(since.getTime() + (index + 1) * 86400000);
    const key = date.toISOString().slice(0, 10);
    return {
      key,
      label: date.toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: 'short',
      }),
      views: events
        .filter(
          (item) =>
            item.event_type === 'profile_view' && item.event_day === key,
        )
        .reduce((total, item) => total + Number(item.event_count), 0),
      clicks: events
        .filter(
          (item) => item.event_type === 'link_click' && item.event_day === key,
        )
        .reduce((total, item) => total + Number(item.event_count), 0),
    };
  });
  const popular = links
    .map((link) => ({
      ...link,
      clicks: events
        .filter(
          (event) =>
            event.event_type === 'link_click' &&
            event.social_link_id === link.id,
        )
        .reduce((total, event) => total + Number(event.event_count), 0),
    }))
    .sort((a, b) => b.clicks - a.clicks)
    .slice(0, 5);
  return (
    <>
      <WorkspaceReady route="/dashboard/analytics" />
      <DashboardHeader
        back
        eyebrow="Activité"
        title="Vos statistiques"
        description="Les vues et les actions sur votre carte."
        action={
          <div className="period-tabs">
            {[7, 30, 90].map((days) => (
              <Link
                className={days === period ? 'active' : ''}
                href={`/dashboard/analytics?period=${days}`}
                aria-current={days === period ? 'page' : undefined}
                scroll={false}
                key={days}
              >
                {days} j
              </Link>
            ))}
          </div>
        }
      />
      <WorkspacePaper>
        <div className="stat-grid">
          <article>
            <Eye />
            <span>Vues</span>
            <strong>{views}</strong>
          </article>
          <article>
            <MousePointerClick />
            <span>Clics</span>
            <strong>{clicks}</strong>
          </article>
          <article>
            <Download />
            <span>QR téléchargés</span>
            <strong>{qrDownloads}</strong>
          </article>
          <article>
            <TrendingUp />
            <span>Taux de clic</span>
            <strong>{views ? Math.round((clicks / views) * 100) : 0}%</strong>
          </article>
        </div>
        <p className="analytics-definition">
          Taux de clic : nombre de clics ÷ nombre de vues ; une visite peut
          produire plusieurs clics.
        </p>
        <section className="panel chart-panel">
          <div className="panel-title">
            <div>
              <h2>Activité</h2>
              <p>Vues et clics sur {period} jours</p>
            </div>
            <BarChart3 />
          </div>
          {events.length ? (
            <ActivityChart days={days} />
          ) : (
            <div className="empty-chart">
              <BarChart3 />
              <h3>
                Vos statistiques apparaîtront après les premières visites.
              </h3>
              <p>Partagez votre Qard pour mesurer les interactions.</p>
              <Link
                scroll={false}
                className="button button-ghost"
                href="/dashboard/qr"
              >
                Afficher mon QR code
              </Link>
            </div>
          )}
        </section>
        <section className="panel popular-panel">
          <h2>Liens populaires</h2>
          {popular.length ? (
            popular.map((link) => (
              <div key={link.id}>
                <span>{platformLabels[link.platform] ?? link.label}</span>
                <strong>
                  {link.clicks} clic{link.clicks === 1 ? '' : 's'}
                </strong>
              </div>
            ))
          ) : (
            <div className="analytics-empty-links">
              <p>
                Ajoutez un contact puis partagez votre Qard pour voir les clics
                ici.
              </p>
              <Link
                scroll={false}
                className="button button-ghost"
                href="/dashboard/links"
              >
                Ajouter un contact
              </Link>
            </div>
          )}
        </section>
      </WorkspacePaper>
    </>
  );
}

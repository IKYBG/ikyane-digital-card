'use client';
import { useSearchParams } from 'next/navigation';
import { haptic } from '@/lib/qard/haptics';
import type { buildAnalytics } from '@/lib/qard/analytics-summary';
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

import { platformLabels } from '@/lib/qard/social';

export function AnalyticsView({
  reports,
}: {
  reports: ReturnType<typeof buildAnalytics>;
}) {
  const raw = useSearchParams().get('period');
  const period = raw === '7' ? 7 : raw === '90' ? 90 : 30;
  const { views, clicks, days, hasEvents, popular, qrDownloads } =
    reports[period];
  return (
    <>
      <WorkspaceReady route="/dashboard/analytics" />
      <DashboardHeader
        back
        eyebrow="Activité"
        title="Vos statistiques"
        description="Les vues et les actions sur votre carte."
        action={
          <div className="period-tabs" data-period={period}>
            {[7, 30, 90].map((days) => (
              <a
                onClick={(event) => {
                  if (
                    event.button ||
                    event.ctrlKey ||
                    event.metaKey ||
                    event.shiftKey ||
                    event.altKey
                  )
                    return;
                  event.preventDefault();
                  if (period === days) return;
                  haptic('selection');
                  window.history.pushState(null, '', event.currentTarget.href);
                }}
                className={days === period ? 'active' : ''}
                href={`/dashboard/analytics?period=${days}`}
                aria-current={days === period ? 'page' : undefined}
                key={days}
              >
                {days} j
              </a>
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
          Le taux de clic rapporte les clics aux vues. Une même visite peut
          générer plusieurs clics.
        </p>
        <section className="panel chart-panel">
          <div className="panel-title">
            <div>
              <h2>Activité</h2>
              <p>Vues et clics sur {period} jours</p>
            </div>
            <BarChart3 />
          </div>
          {hasEvents ? (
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

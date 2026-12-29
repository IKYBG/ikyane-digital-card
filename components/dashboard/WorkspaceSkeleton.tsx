import { DashboardHeader } from './DashboardHeader';
import { WorkspacePaper } from './WorkspacePaper';
import sk from './WorkspaceSkeleton.module.css';

// Only statistics need a new server query between dashboard sections.
export type SkeletonLayout = { socialCount?: number };
function Bar({ width = 90 }: { width?: number }) {
  return <b className={sk.bar} style={{ width }} />;
}
const rows = (n: number) => Array.from({ length: n }, (_, i) => i);
function Text({ children }: { children: string }) {
  return <b className={sk.text}>{children}</b>;
}
export function WorkspaceSkeleton({ socialCount = 0 }: SkeletonLayout) {
  return (
    <>
      <DashboardHeader
        back
        title="Vos statistiques"
        description="Les vues et les actions sur votre carte."
        action={
          <div className="period-tabs">
            {[7, 30, 90].map((days) => (
              <a key={days} href={`/dashboard/analytics?period=${days}`}>
                {days} j
              </a>
            ))}
          </div>
        }
      />
      <WorkspacePaper>
        <div className="stat-grid">
          {rows(4).map((i) => (
            <article key={i}>
              <div className={sk.icon} style={{ height: 17, width: 17 }} />
              <span>
                <Bar width={60} />
              </span>
              <strong>
                <Bar width={36} />
              </strong>
            </article>
          ))}
        </div>
        <p className="analytics-definition">
          Le taux de clic rapporte les clics aux vues. Une même visite peut
          générer plusieurs clics.
        </p>
        <section className="panel chart-panel">
          <div className="panel-title">
            <div>
              <h2>Activité</h2>
              <p>
                <Bar width={115} />
              </p>
            </div>
          </div>
          <div className="empty-chart">
            <svg width="24" height="24" aria-hidden="true" />
            <h3>
              <Text>
                Vos statistiques apparaîtront après les premières visites.
              </Text>
            </h3>
            <p>
              <Text>Partagez votre Qard pour mesurer les interactions.</Text>
            </p>
            <button type="button" className="button button-ghost" disabled>
              <Text>Afficher mon QR code</Text>
            </button>
          </div>
        </section>
        <section className="panel popular-panel">
          <h2>Liens populaires</h2>
          {socialCount ? (
            rows(Math.min(socialCount, 5)).map((i) => (
              <div key={i}>
                <span>
                  <Bar />
                </span>
                <strong>
                  <Bar width={42} />
                </strong>
              </div>
            ))
          ) : (
            <div className="analytics-empty-links">
              <Bar width={145} />
            </div>
          )}
        </section>
      </WorkspacePaper>
    </>
  );
}

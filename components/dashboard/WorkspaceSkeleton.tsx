import { DashboardHeader } from './DashboardHeader';
import { LivingWave } from '@/components/qard/LivingWave';
import styles from '@/app/dashboard/dashboard.module.css';

const Bar = ({ wide = false }: { wide?: boolean }) => (
  <i className={`sk-bar${wide ? ' sk-wide' : ''}`} />
);
const Fields = () => (
  <div className="sk-fields">
    {[0, 1, 2].map((n) => (
      <div key={n}>
        <Bar />
        <Bar wide />
      </div>
    ))}
  </div>
);
const Header = ({ title }: { title: string }) => (
  <header className="page-heading sk-heading">
    <h1>{title}</h1>
    <Bar />
  </header>
);

/** Silhouettes mirror the actual route, never another screen's placeholder. */
export function WorkspaceSkeleton({ path }: { path: string }) {
  const kind = path.split('/')[2] || 'home';
  if (kind === 'home')
    return (
      <div className={`${styles.overview} q-home sk-screen`} aria-hidden="true">
        <header className={styles.heading}>
          <h1>
            <Bar wide />
          </h1>
          <p className={styles.status}>
            <Bar />
          </p>
        </header>
        <div className={styles.grid}>
          <div className={styles.main}>
            <article className={styles.card}>
              <div className={styles.identity}>
                <i className="sk-avatar" />
                <div>
                  <Bar wide />
                  <Bar />
                </div>
              </div>
            </article>
            <div className={styles.ticket}>
              <i className="sk-qr" />
              <div>
                <Bar wide />
                <Bar />
              </div>
            </div>
            <div className={styles.actions}>
              <i className="sk-pill" />
              <i className="sk-pill" />
            </div>
            <section className={styles.share}>
              <LivingWave className={styles.shareWave} />
              <p className={styles.url}>
                <Bar wide />
              </p>
              <div className="sk-actions">
                <i className="sk-pill" />
                <i className="sk-pill" />
              </div>
            </section>
          </div>
        </div>
      </div>
    );
  if (kind === 'editor')
    return (
      <div className="q-editor-layout sk-screen" aria-hidden="true">
        <section className="q-editor-column">
          <header className="q-identity-head">
            <h1>Mon identité</h1>
            <Bar />
          </header>
          <div className="sk-identity-card">
            <div className="sk-banner" />
            <div className="sk-identity-name">
              <i className="sk-avatar" />
              <div>
                <Bar wide />
                <Bar />
              </div>
            </div>
          </div>
          <section className="q-identity-paper">
            <Fields />
          </section>
        </section>
        <aside className="sk-preview">
          <div className="sk-banner" />
          <Fields />
        </aside>
      </div>
    );
  if (kind === 'links')
    return (
      <div className="sk-screen sk-links" aria-hidden="true">
        <Header title="Mes liens" />
        <div className="sk-socials">
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <div key={n}>
              <i />
              <Bar />
            </div>
          ))}
        </div>
        <div className="sk-link-paper">
          <i className="sk-emblem" />
          <Bar wide />
          <Fields />
          <i className="sk-pill" />
        </div>
      </div>
    );
  if (kind === 'qr')
    return (
      <div className="sk-screen" aria-hidden="true">
        <Header title="Votre QR code" />
        <div className="sk-qr-layout">
          <section className="sk-panel">
            <i className="sk-qr-large" />
            <Bar />
            <i className="sk-pill" />
          </section>
          <section className="sk-panel">
            <Fields />
          </section>
        </div>
      </div>
    );
  if (kind === 'appearance')
    return (
      <div className="sk-screen" aria-hidden="true">
        <DashboardHeader
          title="Votre style"
          description="Composez une carte qui vous ressemble."
        />
        <div className="qstyle-layout">
          <section className="qstyle-studio">
            <header className="qstyle-studio-head">
              <div>
                <span>Apparence de votre Qard</span>
                <h2>Palette & matière</h2>
                <p>Choisissez une palette, puis ajustez ses finitions.</p>
              </div>
              <div className="qstyle-mobile-preview">
                <i className="sk-pill" />
              </div>
            </header>
            <div className="sk-style-tabs">
              {[0, 1, 2].map((n) => (
                <Bar key={n} />
              ))}
            </div>
            <div className="qstyle-stage-heading">
              <h3>Une palette qui vous ressemble</h3>
              <p>Des couleurs accordées, du fond jusqu’aux boutons.</p>
            </div>
            <div className="sk-style-signature">
              <Bar wide />
            </div>
            <div className="sk-style-families">
              {[0, 1, 2].map((n) => (
                <i className="sk-pill" key={n} />
              ))}
            </div>
            <div className="qstyle-theme-grid sk-style-themes">
              {[0, 1, 2, 3].map((n) => (
                <div key={n}>
                  <i />
                  <Bar wide />
                  <Bar />
                </div>
              ))}
            </div>
          </section>
          <aside className="sk-preview sk-style-preview">
            <div className="sk-banner" />
            <Fields />
          </aside>
        </div>
      </div>
    );
  if (kind === 'analytics')
    return (
      <div className="sk-screen" aria-hidden="true">
        <Header title="Vos statistiques" />
        <div className="sk-metrics">
          {[0, 1, 2, 3, 4].map((n) => (
            <section className="sk-panel" key={n}>
              <Bar />
              <Bar wide />
            </section>
          ))}
        </div>
        <section className="sk-panel sk-chart">
          <Bar wide />
        </section>
      </div>
    );
  return (
    <div className="sk-screen" aria-hidden="true">
      <Header title="Réglages" />
      <section className="sk-panel">
        <Fields />
        <i className="sk-pill" />
      </section>
    </div>
  );
}

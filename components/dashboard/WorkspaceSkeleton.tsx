import { LivingWave } from '@/components/qard/LivingWave';
import qrStyles from './QRManager.module.css';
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
        <Header title="Mon QR code" />
        <div className={qrStyles.workspace}>
          <section className={qrStyles.card}>
            <header className={qrStyles.identity}>
              <i className={qrStyles.avatar} />
              <Bar />
            </header>
            <div className={qrStyles.code}>
              <div className={qrStyles.placeholder} />
            </div>
            <p className={qrStyles.instruction}>
              Un scan ouvre votre carte. Aucun compte nécessaire.
            </p>
            <div className={qrStyles.actions}>
              <i className="sk-pill" />
              <i className="sk-pill" />
            </div>
          </section>
          <div className={qrStyles.linkArea}>
            <div className={qrStyles.paper} />
            <section className={qrStyles.linkSection}>
              <Bar />
              <Fields />
            </section>
          </div>
        </div>
      </div>
    );
  if (kind === 'appearance')
    return (
      <div className="sk-screen sk-style-current" aria-hidden="true">
        <div className="sk-preview">
          <div className="sk-banner" />
          <Fields />
          <i className="sk-pill" />
        </div>
        <section className="sk-panel">
          <div className="sk-style-tabs">
            <Bar wide />
            <Bar wide />
          </div>
          <div className="sk-motif-row">
            {[0, 1, 2, 3].map((n) => (
              <div key={n}>
                <i className="sk-motif" />
                <Bar />
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  if (kind === 'analytics')
    return (
      <div className="sk-screen" aria-hidden="true">
        <Header title="Vos statistiques" />
        <div className="sk-metrics">
          {[0, 1, 2, 3].map((n) => (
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

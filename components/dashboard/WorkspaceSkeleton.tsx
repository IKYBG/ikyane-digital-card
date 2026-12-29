import { LivingWave } from '@/components/qard/LivingWave';
import { DashboardHeader } from './DashboardHeader';
import { WorkspacePaper } from './WorkspacePaper';
import qr from './QRManager.module.css';
import home from '@/app/dashboard/dashboard.module.css';
import card from '@/components/qard/QardPreview.module.css';
import slide from '@/components/qard/SlideCommit.module.css';
import sk from './WorkspaceSkeleton.module.css';

// Size the placeholders with the actual route containers and line boxes.
// Only unknown text and media get a neutral fill.
function Bar({ width = 90 }: { width?: number }) {
  return <b className={sk.bar} style={{ width }} />;
}
const rows = (n: number) => Array.from({ length: n }, (_, i) => i);
export type SkeletonLayout = {
  displayName?: string;
  headline?: string | null;
  linkCount?: number;
  published?: boolean;
  facts?: string[];
  dark?: boolean;
  socialCount?: number;
};
// Use the same wrapping as the real profile on narrow screens.
function Text({ children }: { children: string }) {
  return <b className={sk.text}>{children}</b>;
}
function Overview({ displayName }: SkeletonLayout) {
  return (
    <div className={`${home.overview} q-home`}>
      <header className={home.heading}>
        <h1>
          <Text>{`Bonjour, ${displayName?.split(' ')[0] ?? 'vous'}.`}</Text>
        </h1>
        <p className={home.status} style={{ minHeight: '1lh' }}>
          <i />
          <Bar />
        </p>
      </header>
      <div className={home.grid}>
        <div className={home.main}>
          <article className={home.card}>
            <div className={home.identity}>
              <span className={`${home.avatarFallback} ${sk.fill}`} />
              <div>
                <h2>
                  <Bar width={128} />
                </h2>
                <p>
                  <Bar />
                </p>
              </div>
              <span className={home.edit} />
            </div>
          </article>
          <div className={home.ticket}>
            <span className={`${home.qrTile} ${sk.fill}`} />
            <span>
              <strong>Mon QR code</strong>
              <span className={home.ticketAction}>
                <Text>Afficher</Text>
              </span>
            </span>
          </div>
          <div className={home.actions}>
            <button type="button" disabled>
              <span>
                <Bar />
              </span>
            </button>
            <button type="button" disabled>
              <span>
                <Bar />
              </span>
            </button>
          </div>
          <section className={home.share}>
            <LivingWave className={home.shareWave} />
            <div className={home.url}>
              <Bar width={210} />
            </div>
            <div className={sk.pair}>
              <span />
              <span />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
function Identity({ displayName, headline }: SkeletonLayout) {
  return (
    <div className="identity-workspace">
      <div className="q-editor-layout">
        <section className="q-editor-column">
          <div className="editor-form q-identity-form">
            <header className="q-identity-head">
              <div>
                <h1>Mon identité</h1>
              </div>
              <div className="save-state idle">
                <Bar />
              </div>
            </header>
            <div className="profile-form-section q-identity-section">
              <div className="q-edit-card">
                <div className="q-photo-control media-banners media-card">
                  <div className={`q-photo-preview banner ${sk.fill}`} />
                </div>
                <div className="q-photo-control media-avatars media-card">
                  <div className={`q-photo-preview avatar ${sk.fill}`} />
                </div>
                <div className="q-edit-card-name">
                  <strong>
                    <Text>{displayName ?? ''}</Text>
                  </strong>
                  <span>
                    <Text>{headline ?? ''}</Text>
                  </span>
                </div>
              </div>
            </div>
            <section className="q-identity-paper">
              <LivingWave />
              <div className="q-edit-fields">
                {rows(2).map((i) => (
                  <label key={i}>
                    <i className={sk.icon} />
                    <span>
                      <Bar width={64} />
                      <input
                        disabled
                        aria-label={i ? 'Activité' : 'Nom affiché'}
                        className={sk.field}
                      />
                    </span>
                    <i className={sk.chevron} />
                  </label>
                ))}
              </div>
              <section className="profile-chapters">
                <div className="profile-chapter-tabs q-segmented-tabs">
                  {['Vous', 'Votre univers'].map((title) => (
                    <button type="button" disabled key={title}>
                      <span>{title}</span>
                    </button>
                  ))}
                </div>
                <div className="q-height-motion">
                  <div>
                    <div className="editor-section-body">
                      <div className="field-row two">
                        {['Prénom', 'Nom'].map((name) => (
                          <label key={name}>
                            {name}
                            <input type="text" disabled />
                          </label>
                        ))}
                      </div>
                      <label>
                        Métier
                        <input type="text" disabled />
                      </label>
                    </div>
                    <button
                      className="profile-chapter-next"
                      type="button"
                      disabled
                    >
                      <Bar width={145} />
                    </button>
                  </div>
                </div>
                <div className="profile-chapter-next">
                  <Bar width={180} />
                </div>
              </section>
              <details className="editor-section profile-form-section publication-section">
                <summary aria-label="Visibilité">
                  <span className="section-icon" />
                  <span>
                    <b>Visibilité</b>
                    <small>Publication et signature Qard</small>
                  </span>
                </summary>
              </details>
            </section>
          </div>
        </section>
      </div>
    </div>
  );
}
function Links({ count }: { count: number }) {
  return (
    <div className="links-page">
      <div className="links-workspace">
        <header className="links-page-heading">
          <h1>Mes liens</h1>
          <p style={{ minHeight: '1lh' }}>
            <Bar width={162} />
          </p>
        </header>
        <div className="links-add-button" style={{ minHeight: 48 }}>
          <Bar width={140} />
        </div>
        <section className="links-card links-on-card">
          <header className="links-section-heading">
            <h2>Sur ma Qard</h2>
            <div className="links-organize">
              <Bar width={77} />
            </div>
          </header>
          {count > 1 && (
            <p className="links-organize-help">
              Maintenez un lien, puis faites-le glisser.
            </p>
          )}
          {count ? (
            <div className="links-ledger">
              {rows(Math.min(count, 4)).map((i) => (
                <article key={i} className="sortable-link contact-line">
                  <div className="contact-line-main">
                    <span className={`contact-line-platform ${sk.fill}`} />
                    <div>
                      <Bar width={110} />
                      <br />
                      <Bar width={76} />
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="links-empty">
              <p>Votre premier lien commence ici.</p>
              <button disabled type="button">
                <Bar />
              </button>
            </div>
          )}
          {count > 4 && (
            <div className="links-see-all">
              <Bar width={175} />
            </div>
          )}
        </section>
        <div className="q-paper-tail links-paper-tail">
          <LivingWave className="q-paper-wave" />
          <section className="links-card links-quick-add">
            <header className="links-platform-heading">
              <h2>Ajouter une plateforme</h2>
              <label className="link-platform-search">
                <i className={sk.chevron} />
                <input
                  disabled
                  aria-label="Rechercher une plateforme"
                  className={sk.field}
                />
              </label>
            </header>
            <div className="link-platform-grid">
              {rows(4).map((i) => (
                <div key={i} className="link-platform-tile">
                  <span className={`link-platform-icon ${sk.fill}`} />
                  <Bar width={66} />
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
function Style({ displayName, headline, facts, dark }: SkeletonLayout) {
  return (
    <div className="qstyle-layout qstyle-canvas-layout">
      <aside className="qstyle-mobile-canvas">
        <div className="live-card-full">
          <div className="live-card-readable">
            <article
              className={`${card.root} ${card.compact} ${card.publicView}`}
            >
              <div className={`${card.flip} ${sk.card}`} data-dark={dark}>
                <section className={`${card.face} ${card.front}`}>
                  <div className={`${card.banner} ${sk.fill}`} />
                  <div className={card.frontPanel}>
                    <div className={card.identity}>
                      <div className={`${card.avatar} ${sk.fill}`} />
                      <div className={card.nameRow}>
                        <h2>
                          <Text>{displayName ?? ''}</Text>
                        </h2>
                        {headline && (
                          <p>
                            <Text>{headline}</Text>
                          </p>
                        )}
                      </div>
                    </div>
                    <div className={card.identityFacts}>
                      {facts?.map((value, index) => (
                        <p key={index}>
                          <svg aria-hidden="true" viewBox="0 0 24 24">
                            <rect
                              width="24"
                              height="24"
                              rx="8"
                              fill="#dfe1df"
                            />
                          </svg>
                          <span>
                            <Text>{value}</Text>
                          </span>
                        </p>
                      ))}
                    </div>
                    <div className={`${slide.track} ${sk.fill}`} />
                  </div>
                </section>
              </div>
            </article>
          </div>
        </div>
      </aside>
      <div className="qstyle-controls qstyle-paper q-paper-tail">
        <LivingWave className="q-paper-wave" />
        <section className="qstyle-studio qstyle-refined">
          <header className="qstyle-studio-head">
            <div className="style-commit">
              <Bar width={180} />
            </div>
          </header>
          <div className="qstyle-tabs q-segmented-tabs">
            {['Motif', 'Thème'].map((t) => (
              <button type="button" disabled key={t}>
                {t}
              </button>
            ))}
          </div>
          <div className="qstyle-tab-content">
            <div className="qstyle-catalog-head" style={{ minHeight: 44 }}>
              <Bar width={60} />
              <Bar width={82} />
            </div>
            <div className="qstyle-motif-grid">
              {rows(4).map((i) => (
                <div className="qstyle-choice" key={i}>
                  <span
                    className={`qstyle-sample qstyle-motif-sample ${sk.fill}`}
                  />
                  <span className="qstyle-choice-label">
                    <Bar width={49} />
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
function Menu() {
  return (
    <div className="q-menu-page">
      <h1>Menu</h1>
      <div className="q-menu-profile">
        <span className={`q-menu-avatar-fallback ${sk.fill}`} />
        <span>
          <strong>
            <Bar width={132} />
          </strong>
          <small style={{ minHeight: '1lh' }}>
            <Bar />
          </small>
        </span>
      </div>
      <div className="q-paper-tail q-menu-paper">
        <LivingWave className="q-paper-wave" />
        <div className="q-menu-actions">
          {rows(6).map((i) => (
            <button type="button" key={i} disabled>
              <i className={sk.icon} />
              <Bar width={130} />
            </button>
          ))}
        </div>
        <div className="q-menu-signout">
          <Bar width={133} />
        </div>
      </div>
    </div>
  );
}
function Code({ displayName, published }: SkeletonLayout) {
  return (
    <>
      <DashboardHeader back title="Mon QR code" />
      <div className={qr.workspace}>
        <section className={qr.card}>
          <header className={qr.identity}>
            <span className={qr.avatar} />
            <div>
              <strong>
                <Text>{displayName ?? ''}</Text>
              </strong>
              <span>
                <i />
                <Text>{published ? 'Qard en ligne' : 'Qard masquée'}</Text>
              </span>
            </div>
          </header>
          <div className={qr.code}>
            <div className={qr.placeholder} />
          </div>
          <p className={qr.instruction}>
            Un scan ouvre votre carte. Aucun compte nécessaire.
          </p>
          <div className={qr.actions}>
            <span className={qr.primary}>
              <Bar />
            </span>
            <span className={qr.secondary}>
              <Bar />
            </span>
          </div>
        </section>
        <div className={qr.linkArea}>
          <div className={qr.paper}>
            <LivingWave className={qr.wave} />
          </div>
          <section className={qr.linkSection}>
            <h2>Ou envoyez votre lien</h2>
            <div
              className={qr.copyField}
              style={{ minHeight: 52, alignItems: 'center' }}
            >
              <Bar width={186} />
            </div>
            <p>
              Votre QR reste utilisable quand vous modifiez vos informations.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
function Analytics({ socialCount = 0 }: SkeletonLayout) {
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
function Settings() {
  return (
    <>
      <DashboardHeader
        back
        title="Paramètres"
        description="Votre adresse, vos accès et vos données."
      />
      <WorkspacePaper>
        <div className="qsettings">
          <div className="qsettings-profile">
            <header>
              <h2>Adresse de votre Qard</h2>
              <p>
                Pour votre nom et vos informations, modifiez votre identité.
              </p>
            </header>
            <div className={sk.address}>
              <div>
                <Bar />
              </div>
              <div className="qsettings-address" style={{ minHeight: 50 }}>
                <Bar width={156} />
              </div>
              <small>
                <Bar width={62} />
              </small>
            </div>
            <p className="qsettings-url">
              <Bar width={155} />
            </p>
            <button type="button" disabled className="button qsettings-save">
              <Bar />
            </button>
          </div>
          <div className="qsettings-disclosure q-disclosure">
            <div className="q-disclosure-trigger">
              <span>
                <strong>
                  <Text>Connexion et sécurité</Text>
                </strong>
                <small>
                  <Text>Votre e-mail et votre mot de passe</Text>
                </small>
              </span>
              <i className={sk.chevron} />
            </div>
          </div>
          <section className="qsettings-data">
            <header>
              <h2>Vos données</h2>
              <p>
                <Bar width={175} />
              </p>
            </header>
          </section>
        </div>
      </WorkspacePaper>
    </>
  );
}

export function WorkspaceSkeleton({
  path,
  linkCount = 5,
  published,
  facts,
  dark,
  socialCount,
  displayName,
  headline,
}: SkeletonLayout & { path: string }) {
  switch (path.split('/')[2]) {
    case 'editor':
      return <Identity displayName={displayName} headline={headline} />;
    case 'links':
      return <Links count={linkCount} />;
    case 'appearance':
      return (
        <Style
          displayName={displayName}
          headline={headline}
          facts={facts}
          dark={dark}
        />
      );
    case 'menu':
      return <Menu />;
    case 'qr':
      return <Code displayName={displayName} published={published} />;
    case 'analytics':
      return <Analytics socialCount={socialCount} />;
    case 'settings':
      return <Settings />;
    default:
      return <Overview displayName={displayName} />;
  }
}

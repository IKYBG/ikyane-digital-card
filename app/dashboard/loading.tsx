export default function DashboardLoading() {
  return (
    <output
      className="workspace-skeleton"
      aria-label="Chargement de votre Qard"
    >
      <div className="skeleton-title" />
      <div className="skeleton-card">
        <i />
        <div>
          <b />
          <span />
        </div>
      </div>
      <div className="skeleton-actions">
        <i />
        <i />
      </div>
      <span className="sr-only">Votre Qard arrive…</span>
    </output>
  );
}

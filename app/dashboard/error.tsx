'use client';
export default function DashboardError({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <div className="dashboard-error">
      <b>Qard</b>
      <h1>Impossible de charger ton espace.</h1>
      <p>
        La connexion a été interrompue. Vos données sont conservées ; réessayez
        dans quelques instants.
      </p>
      <button className="button" onClick={reset}>
        Réessayer
      </button>
    </div>
  );
}

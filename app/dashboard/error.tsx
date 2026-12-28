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
      <h1>Impossible de charger votre espace.</h1>
      <p>
        Ce contenu n’a pas pu être chargé. Réessayez dans quelques instants.
        Vous pouvez aussi rejoindre une autre rubrique.
      </p>
      <button className="button" onClick={reset}>
        Réessayer
      </button>
    </div>
  );
}

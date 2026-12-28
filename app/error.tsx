'use client';
import { QardLogo } from '@/components/qard/QardLogo';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="qard-site global-error">
      <QardLogo linked={false} />
      <span>Erreur</span>
      <h1>Impossible d’afficher cette page.</h1>
      <p>Vérifiez votre connexion, puis réessayez.</p>
      <button className="button" onClick={reset}>
        Réessayer
      </button>
    </main>
  );
}

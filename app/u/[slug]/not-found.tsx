'use client';
import Link from 'next/link';
import { QardLogo } from '@/components/qard/QardLogo';
export default function QardNotFound() {
  return (
    <main className="public-qard-error">
      <QardLogo />
      <h1>Cette Qard n’existe pas.</h1>
      <p>
        Cette carte est indisponible ou son adresse est incorrecte. Vérifiez le
        lien auprès de la personne qui vous l’a partagé.
      </p>
      <button className="button" onClick={() => window.location.reload()}>
        Réessayer
      </button>
      <Link href="/signup">Créer ma Qard</Link>
    </main>
  );
}

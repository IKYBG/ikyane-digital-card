import Link from 'next/link';
import { QardLogo } from '@/components/qard/QardLogo';
export default function QardNotFound() {
  return (
    <main className="public-qard-error">
      <QardLogo />
      <h1>Cette Qard n’existe pas.</h1>
      <p>Vérifie l’adresse ou crée ta propre identité numérique.</p>
      <Link className="button" href="/signup">
        Créer ma Qard
      </Link>
    </main>
  );
}

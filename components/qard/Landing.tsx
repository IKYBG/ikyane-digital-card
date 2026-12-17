'use client';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, QrCode, UserRound, Link2 } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { QardLogo } from './QardLogo';
import { qardMotion } from '@/lib/qard/motion';
export function Landing() {
  const reduced = useReducedMotion();
  return (
    <main className="qard-landing">
      <header>
        <nav aria-label="Navigation principale">
          <Link href="/card">Exemple</Link>
          <Link href="/pricing">Tarifs</Link>
          <Link href="/login">Connexion</Link>
        </nav>
      </header>
      <section className="landing-intro">
        <div className="landing-photograph">
          <Image
            src="/design/rencontre-landing.webp"
            alt="Deux personnes se rencontrent dans une rue ensoleillée"
            fill
            priority
            sizes="100vw"
          />
        </div>
        <motion.div
          className="landing-story"
          initial={reduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: qardMotion.ease }}
        >
          <h1 className="landing-wordmark" aria-label="Qard">
            Qard<span aria-hidden="true">*</span>
          </h1>
          <p>
            Quelques secondes pour se rencontrer.
            <br />
            Un scan pour se retrouver.
          </p>
          <div className="qard-landing-actions">
            <Link className="landing-cta landing-cta-primary" href="/signup">
              Créer ma Qard <ArrowRight aria-hidden="true" />
            </Link>
            <Link className="landing-cta landing-cta-example" href="/card">
              Voir un exemple <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </motion.div>
      </section>
      <section className="landing-how" aria-label="Comment fonctionne Qard">
        <div>
          <UserRound />
          <h2>À votre image.</h2>
          <p>Personnalisez votre carte, vos photos et vos liens.</p>
        </div>
        <div>
          <QrCode />
          <h2>Un simple scan.</h2>
          <p>Montrez votre QR. Votre carte s’ouvre sur son téléphone.</p>
        </div>
        <div>
          <Link2 />
          <h2>Gardez le contact.</h2>
          <p>Vos coordonnées restent à jour, même après le partage.</p>
        </div>
      </section>
      <footer>
        <QardLogo />
        <nav aria-label="Informations">
          <Link href="/privacy">Confidentialité</Link>
          <Link href="/terms">Conditions</Link>
        </nav>
      </footer>
    </main>
  );
}

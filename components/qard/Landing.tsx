'use client';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  ArrowUpRight,
  QrCode,
  UserRound,
  Link2,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { QardLogo } from './QardLogo';
import { qardMotion } from '@/lib/qard/motion';
export function Landing() {
  const reduced = useReducedMotion();
  return (
    <main className="qard-landing">
      <header>
        <QardLogo />
        <nav aria-label="Navigation principale">
          <Link href="/pricing">Les offres</Link>
          <Link href="/login" className="outline-pill">
            Se connecter <ArrowUpRight size={17} />
          </Link>
        </nav>
      </header>
      <section className="landing-intro">
        <div className="landing-photograph">
          <Image
            src="/design/rencontre-signup.webp"
            alt="Deux personnes se rencontrent dans une rue ensoleillée"
            fill
            priority
            sizes="(min-width: 900px) 57vw, 100vw"
          />
        </div>
        <motion.div
          className="landing-story"
          initial={reduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: qardMotion.ease }}
        >
          <span className="landing-caption">
            Chaque rencontre peut compter.
          </span>
          <h1>
            Scanne.
            <br />
            Une nouvelle façon
            <br />
            de se présenter.
          </h1>
          <p>
            Votre photo, vos réseaux, vos coordonnées.
            <br />
            Une carte à votre image, partagée en un geste.
          </p>
          <Link className="button" href="/signup">
            Créer ma Qard <ArrowRight size={23} />
          </Link>
          <span className="landing-reassurance">
            Gratuit. Sans application à télécharger.
          </span>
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

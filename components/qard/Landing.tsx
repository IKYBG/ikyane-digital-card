'use client';
import Link from 'next/link';
import Image, { getImageProps } from 'next/image';
import { ArrowRight, QrCode, UserRound, Link2 } from 'lucide-react';
import * as motion from 'motion/react-m';
import { useReducedMotion } from 'motion/react';
import { QardLogo } from './QardLogo';
import { qardMotion } from '@/lib/qard/motion';
import { ParticleImage } from './ParticleImage';
export function Landing() {
  const reduced = useReducedMotion();
  const photo = {
    alt: 'Deux silhouettes se rencontrent dans un jeu d’ombres et de lumière',
    sizes: '100vw',
    priority: true,
  };
  const desktop = getImageProps({
    ...photo,
    src: '/design/qard-shadows-home-landscape.webp',
    width: 2400,
    height: 1350,
  }).props;
  const mobile = getImageProps({
    ...photo,
    src: '/design/qard-shadows-home-portrait.webp',
    width: 1200,
    height: 1800,
  }).props;
  return (
    <main className="qard-landing">
      <section className="welcome-card">
        <QardLogo linked={false} />
        <div className="ticket-stage">
          <div className="welcome-ticket" aria-hidden="true">
            <QardLogo linked={false} />
            <div>
              <Image
                src="/qard-demo-avatar.jpg"
                width={52}
                height={52}
                alt=""
              />
              <span>
                Camille Morel<small>Designer produit</small>
              </span>
            </div>
          </div>
        </div>
        <h1>
          Une carte qui
          <br />
          vous ressemble.
        </h1>
        <Link href="/signup">Créer un compte</Link>
        <Link href="/login">Me connecter</Link>
      </section>
      <header>
        <nav aria-label="Navigation principale">
          <Link href="/u/ikyane">Exemple</Link>
          <Link href="/pricing">Tarifs</Link>
          <Link href="/login">Connexion</Link>
        </nav>
      </header>
      <section className="landing-intro" data-particle-surface>
        <div className="landing-photograph">
          <ParticleImage>
            <picture>
              <source
                media="(min-width: 900px)"
                srcSet={desktop.srcSet}
                sizes="100vw"
              />
              {/* Art-directed source selection: the mobile photograph is never stretched across desktop. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                {...mobile}
                alt={photo.alt}
                fetchPriority="high"
                style={{ animation: 'none' }}
              />
            </picture>
          </ParticleImage>
        </div>

        <motion.div
          className="landing-story"
          initial={reduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.48, ease: qardMotion.sheet }}
        >
          <h1 className="landing-wordmark" aria-label="Qard">
            Qard<span aria-hidden="true">*</span>
          </h1>
          <p>
            Vos coordonnées et réseaux sur une seule carte.
            <br />
            Un scan pour se retrouver.
          </p>
          <div className="qard-landing-actions">
            <Link className="landing-cta landing-cta-primary" href="/signup">
              Créer ma Qard <ArrowRight aria-hidden="true" />
            </Link>
            <Link className="landing-cta landing-cta-example" href="/u/ikyane">
              Voir un exemple <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </motion.div>
      </section>
      <section className="landing-how" aria-label="Comment fonctionne Qard">
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: reduced ? 0 : 0.48, ease: qardMotion.sheet }}
          viewport={{ once: true, amount: 0.35 }}
        >
          <UserRound />
          <h2>À votre image.</h2>
          <p>Personnalisez votre carte, vos photos et vos liens.</p>
        </motion.div>
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: reduced ? 0 : 0.48, ease: qardMotion.sheet }}
          viewport={{ once: true, amount: 0.35 }}
        >
          <QrCode />
          <h2>Un simple scan.</h2>
          <p>Montrez votre QR. Votre carte s’ouvre sur son téléphone.</p>
        </motion.div>
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: reduced ? 0 : 0.48, ease: qardMotion.sheet }}
          viewport={{ once: true, amount: 0.35 }}
        >
          <Link2 />
          <h2>Gardez le contact.</h2>
          <p>Vos coordonnées restent à jour, même après le partage.</p>
        </motion.div>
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

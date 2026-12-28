'use client';
import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Link2,
  Palette,
  QrCode,
} from 'lucide-react';
import { BannerPalette } from '@/components/dashboard/BannerPalette';
import { Collapse } from '@/components/dashboard/Collapse';
import { QardLogo } from './QardLogo';
import { LivingBackground } from './LivingBackground';
import { LivingWave } from './LivingWave';
import styles from './PricingView.module.css';

const questions = [
  {
    title: 'Faut-il une application pour consulter ma Qard ?',
    text: 'Non. Votre lien et votre QR ouvrent votre carte dans le navigateur de la personne qui les reçoit.',
  },
  {
    title: 'Dois-je refaire mon QR après une modification ?',
    text: 'Non. Vos informations sont mises à jour sur la même carte. Le QR continue de mener à votre Qard.',
  },
  {
    title: 'Quand pourrai-je choisir Pro ?',
    text: 'L’abonnement n’est pas encore ouvert. Vous pouvez déjà créer et partager votre carte gratuitement, sans carte bancaire.',
  },
];
export function PricingView({
  signedIn = false,
  banner = null,
  plan = 'free',
}: {
  signedIn?: boolean;
  banner?: string | null;
  plan?: 'free' | 'pro';
}) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <main className={styles.page}>
      {banner && <BannerPalette banner={banner} />}
      <LivingBackground />
      <header className={styles.navigation}>
        <QardLogo href={signedIn ? '/dashboard' : '/'} />
        <Link href={signedIn ? '/dashboard/menu' : '/'}>
          <ArrowLeft size={17} />
          {signedIn ? 'Mon espace' : 'Accueil'}
        </Link>
      </header>
      <section className={styles.intro}>
        <h1>Tarifs</h1>
        <p>
          Votre carte. Vos liens.
          <br />
          Un seul endroit pour vous retrouver.
        </p>
      </section>
      <section className={styles.paper} aria-label="Les offres Qard">
        <LivingWave className={styles.wave} />
        <div className={styles.offers}>
          <article className={styles.free}>
            <header>
              <h2>Qard Gratuit</h2>
              <span>
                {signedIn && plan === 'free' ? 'Votre offre' : 'Disponible'}
              </span>
            </header>
            <p className={styles.price}>
              0 €<small>sans carte bancaire</small>
            </p>
            <p className={styles.description}>
              L’essentiel pour vous présenter et garder le contact.
            </p>
            <ul className={styles.features}>
              <li>
                <Link2 size={21} />
                <span>
                  Vos coordonnées et réseaux
                  <strong>Réunis sur votre carte personnelle.</strong>
                </span>
              </li>
              <li>
                <QrCode size={21} />
                <span>
                  Un lien et un QR à partager
                  <strong>Votre carte s’ouvre en un scan.</strong>
                </span>
              </li>
              <li>
                <Palette size={21} />
                <span>
                  Une carte à votre image
                  <strong>Photo, bannière et styles essentiels.</strong>
                </span>
              </li>
            </ul>
            <Link
              className={styles.primary}
              href={signedIn ? '/dashboard' : '/signup'}
            >
              {signedIn ? 'Retrouver ma Qard' : 'Créer ma Qard gratuitement'}
              <ArrowRight size={20} />
            </Link>
            <p className={styles.note}>
              Modifiez vos informations quand vous le souhaitez.
            </p>
          </article>
          <article className={styles.pro}>
            <header>
              <h2>Qard Pro</h2>
              <span>
                {signedIn && plan === 'pro' ? 'Votre accès Pro' : 'À venir'}
              </span>
            </header>
            <p className={styles.price}>
              4,99 €<small>/ mois · tarif annoncé</small>
            </p>
            <p className={styles.description}>
              Pour aller plus loin dans la personnalisation.
            </p>
            <ul className={styles.future}>
              <li>
                <Check size={17} />
                Davantage de styles
              </li>
              <li>
                <Check size={17} />
                Une présentation sans signature Qard
              </li>
              <li>
                <Check size={17} />
                Un historique de statistiques étendu
              </li>
            </ul>
            <p className={styles.availability}>
              {signedIn && plan === 'pro'
                ? 'Votre accès Pro actuel est conservé. La souscription publique n’est pas encore ouverte.'
                : 'Ces possibilités sont prévues pour Pro. L’abonnement n’est pas encore ouvert.'}
            </p>
          </article>
        </div>
        <section className={styles.questions} aria-label="Questions fréquentes">
          <h2>Avant de commencer</h2>
          {questions.map((question, index) => (
            <div key={question.title} className={styles.question}>
              <h3>
                <button
                  type="button"
                  aria-expanded={open === index}
                  aria-controls={`pricing-answer-${index}`}
                  onClick={() =>
                    setOpen((current) => (current === index ? null : index))
                  }
                >
                  {question.title}
                  <ChevronDown size={19} />
                </button>
              </h3>
              <Collapse id={`pricing-answer-${index}`} open={open === index}>
                <p>{question.text}</p>
              </Collapse>
            </div>
          ))}
        </section>
        <footer className={styles.footer}>
          <QardLogo href={signedIn ? '/dashboard' : '/'} />
          <nav aria-label="Informations légales">
            <Link href="/privacy">Confidentialité</Link>
            <Link href="/terms">Conditions</Link>
          </nav>
        </footer>
      </section>
    </main>
  );
}

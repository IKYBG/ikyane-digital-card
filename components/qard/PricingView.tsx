'use client';
import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Link2,
  Palette,
  QrCode,
  Signature,
  X,
} from 'lucide-react';
import { BannerPalette } from '@/components/dashboard/BannerPalette';
import { haptic } from '@/lib/qard/haptics';
import { QardLogo } from './QardLogo';
import { QardDialog } from './QardDialog';
import { CardOrnament } from './CardOrnament';
import { LivingBackground } from './LivingBackground';
import { LivingWave } from './LivingWave';
import styles from './PricingView.module.css';

const offers = {
  free: [
    [Link2, 'Liens sur une carte signée Qard'],
    [Palette, 'Photo, bannière et motifs au choix'],
    [QrCode, 'Partage par lien ou QR code'],
  ],
  pro: [
    [Palette, 'Photo, bannière et motifs au choix'],
    [Signature, 'Signature Qard facultative'],
    [QrCode, 'Partage par lien ou QR code'],
  ],
} as const;

export function PricingView({
  signedIn = false,
  banner,
  plan = 'free',
  name,
  avatar,
  headline,
}: {
  signedIn?: boolean;
  banner?: string | null;
  plan?: 'free' | 'pro';
  name?: string | null;
  avatar?: string | null;
  headline?: string | null;
}) {
  const [selected, setSelected] = useState(plan);
  const [questions, setQuestions] = useState(false);
  const pro = selected === 'pro';
  const displayName =
    name?.trim() || (signedIn ? 'Votre Qard' : 'Camille Morel');
  const portrait = signedIn ? avatar : '/qard-demo-avatar.jpg';
  return (
    <main
      className={styles.page}
      data-pro={pro}
      data-account={signedIn}
      data-personal={!!banner}
    >
      {banner && <BannerPalette banner={banner} />}
      <LivingBackground />
      <header className={styles.navigation}>
        <QardLogo href={signedIn ? '/dashboard' : '/'} />
        <Link href={signedIn ? '/dashboard/menu' : '/'}>
          <ArrowLeft size={17} />
          {signedIn ? 'Menu' : 'Accueil'}
        </Link>
      </header>
      <div className={styles.layout}>
        <section
          data-edge-content
          className={styles.stage}
          aria-label="Exemple de carte"
        >
          <h1>Offres Qard</h1>
          <div className={styles.stack} aria-hidden="true">
            <div className={styles.card}>
              <div className={styles.cover}>
                <Image
                  src={banner || '/design/lumiere-smooth-mobile.webp'}
                  alt=""
                  fill
                  sizes="340px"
                  loading="eager"
                />
              </div>
              <div className={styles.identity}>
                {portrait ? (
                  <Image alt="" width={56} height={56} src={portrait} />
                ) : (
                  <i>{displayName.charAt(0).toUpperCase()}</i>
                )}
                <div>
                  <strong>{displayName}</strong>
                  <span>
                    {headline ||
                      (signedIn ? 'Ma carte de visite' : 'Designer produit')}
                  </span>
                </div>
              </div>
              <small>
                Créé avec <b>Qard</b>
              </small>
              <div className={styles.ornament}>
                <CardOrnament motif="aster" still thumbnail />
              </div>
            </div>
          </div>
        </section>
        <div className={styles.paper}>
          <LivingWave className={styles.wave} />
          <section
            data-edge-content
            className={styles.panel}
            aria-label="Tarifs Qard"
          >
            <fieldset className={styles.plans} aria-label="Comparer les offres">
              {(['free', 'pro'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={selected === key}
                  onClick={() => {
                    if (selected === key) return;
                    setSelected(key);
                    haptic('selection');
                  }}
                >
                  <span>{key === 'free' ? 'Gratuit' : 'Qard Pro'}</span>
                  <i aria-hidden="true">
                    <Check size={12} strokeWidth={3} />
                  </i>
                  <strong>
                    {key === 'free' ? '0 €' : '4,99 €'}
                    {key === 'pro' && <small> / mois</small>}
                  </strong>
                </button>
              ))}
            </fieldset>
            <div
              className={styles.details}
              aria-live="polite"
              aria-atomic="true"
            >
              <h2>
                {pro
                  ? plan === 'pro'
                    ? 'Votre accès Pro'
                    : 'Pro · À venir'
                  : signedIn && plan === 'free'
                    ? 'Votre offre actuelle'
                    : 'Inclus gratuitement'}
              </h2>
              <ul key={selected}>
                {offers[selected].map(([Icon, text]) => (
                  <li key={text}>
                    <Icon size={20} strokeWidth={1.75} />
                    {text}
                  </li>
                ))}
              </ul>
            </div>
            <Link
              className={styles.primary}
              onNavigate={() => haptic('selection')}
              href={signedIn ? '/dashboard/appearance' : '/signup'}
            >
              {signedIn ? 'Personnaliser ma Qard' : 'Créer ma carte gratuite'}
              <ArrowRight size={20} />
            </Link>
            <p className={styles.note}>
              {pro && plan !== 'pro'
                ? 'Tarif annoncé. Souscription à venir.'
                : plan === 'pro'
                  ? 'Votre accès Pro reste actif.'
                  : 'Sans carte bancaire.'}
            </p>
          </section>
          <footer data-edge-content className={styles.footer}>
            <button
              type="button"
              onClick={() => {
                haptic('soft');
                setQuestions(true);
              }}
            >
              Questions
            </button>
            <Link href="/privacy">Confidentialité</Link>
            <Link href="/terms">Conditions</Link>
          </footer>
        </div>
      </div>
      <AnimatePresence>
        {questions && (
          <QardDialog
            label="Questions fréquentes"
            className={`q-preview-dialog ${styles.help} ${signedIn ? styles.accountHelp : ''}`}
            surfaceMotion="panel"
            dismissOnBackdrop
            onClose={() => setQuestions(false)}
          >
            <section>
              <header>
                <h2>Questions fréquentes</h2>
                <button
                  type="button"
                  aria-label="Fermer"
                  onClick={() => {
                    haptic('soft');
                    setQuestions(false);
                  }}
                >
                  <X size={20} />
                </button>
              </header>
              <h3>Faut-il installer Qard ?</h3>
              <p>
                Non. Votre lien et votre QR code ouvrent la carte dans le
                navigateur, sans compte.
              </p>
              <h3>Faut-il réimprimer mon QR code après une modification ?</h3>
              <p>Non, tant que vous gardez la même adresse de carte.</p>
              <h3>Quand pourrai-je choisir Pro ?</h3>
              <p>
                La souscription publique n’est pas encore ouverte. Les avantages
                et le tarif de 4,99 € par mois sont annoncés pour le lancement.
                Comparer les offres ne modifie pas votre carte.
              </p>
            </section>
          </QardDialog>
        )}
      </AnimatePresence>
    </main>
  );
}

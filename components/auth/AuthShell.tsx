'use client';
import { getImageProps } from 'next/image';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { QardLogo } from '@/components/qard/QardLogo';
import { RouteStage } from '@/components/qard/MotionProvider';
import styles from './auth-shell.module.css';

export function AuthShell({ children }: { children: React.ReactNode }) {
  const signup = usePathname() === '/signup';
  const scene = signup ? 'signup' : 'login';
  const photo = { alt: '', sizes: '100vw' };
  // Cover scales a landscape image by the panel height on tall layouts.
  const landscapeSizes = 'max(55vw, 178vh)';
  const landscape = getImageProps({
    ...photo,
    sizes: landscapeSizes,
    src: `/design/qard-shadows-${scene}-landscape.webp`,
    width: 2400,
    height: 1350,
  }).props;
  const portrait = getImageProps({
    ...photo,
    src: `/design/qard-shadows-${scene}-portrait.webp`,
    width: 1200,
    height: 1800,
  }).props;
  return (
    <main className={`auth-scene ${styles.scene}`} data-scene={scene}>
      <div className={styles.photograph} aria-hidden="true">
        <picture>
          <source
            media="(min-width: 1001px)"
            srcSet={landscape.srcSet}
            sizes={landscapeSizes}
          />
          {/* Each viewport downloads only its matching photograph. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img {...portrait} alt="" loading="eager" fetchPriority="high" />
        </picture>
        <div className={styles.caption}>
          <span>QUELQUES SECONDES. UNE RENCONTRE.</span>
          <p>
            Les belles rencontres
            <br />
            méritent une suite.
          </p>
        </div>
      </div>
      <header className={styles.topbar}>
        <QardLogo />
        <Link href="/" className={styles.back}>
          <ArrowLeft size={17} aria-hidden="true" /> Accueil
        </Link>
      </header>
      <section className={styles.paper}>
        <RouteStage>{children}</RouteStage>
      </section>
    </main>
  );
}

'use client';
import { sheetEase } from '@/lib/qard/motion';
import { getImageProps } from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { AuthHandoffProvider } from './AuthHandoff';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { QardLogo } from '@/components/qard/QardLogo';
import { AuthPanel } from './AuthPanel';
import { ParticleImage } from '@/components/qard/ParticleImage';
import styles from './auth-shell.module.css';

export function AuthShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const signup = path === '/signup' || path === '/onboarding';
  const scene = signup ? 'signup' : 'login';
  return (
    <AuthHandoffProvider>
      <main className={`auth-scene ${styles.scene}`} data-scene={scene}>
        <div
          className={styles.photograph}
          aria-hidden="true"
          data-particle-surface
        >
          <AuthPhotograph scene={scene} />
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
          <AuthPanel>{children}</AuthPanel>
        </section>
      </main>
    </AuthHandoffProvider>
  );
}

type Scene = 'signup' | 'login';
const landscapeSizes = 'max(55vw, 178vh)';
function desktopPhoto(scene: Scene) {
  return getImageProps({
    alt: '',
    loading: 'lazy',
    sizes: landscapeSizes,
    src: `/design/qard-shadows-${scene}-landscape.webp`,
    width: 2400,
    height: 1350,
  }).props;
}
const photos = { signup: desktopPhoto('signup'), login: desktopPhoto('login') };

function AuthPhotograph({ scene }: { scene: Scene }) {
  const [displayed, setDisplayed] = useState(scene);
  const [ready, setReady] = useState<Partial<Record<Scene, HTMLImageElement>>>(
    {},
  );
  const layers = useRef<Partial<Record<Scene, HTMLDivElement | null>>>({});

  const incomingImage = ready[scene];
  useEffect(() => {
    if (scene === displayed) return;
    const layer = layers.current[scene];
    if (!layer || layer.querySelector('img') !== incomingImage) return;
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    // The old layer stays fully opaque beneath the decoded incoming picture.
    // Only opacity is animated; no filters, layout animation or per-frame React.
    const animation = layer.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: reduced ? 0 : 420,
      easing: sheetEase,
      fill: 'forwards',
    });
    animation.onfinish = () => setDisplayed(scene);
    return () => animation.cancel();
  }, [scene, displayed, incomingImage]);

  return (['signup', 'login'] as const)
    .filter((item) => item === displayed || item === scene)
    .map((item) => (
      <div
        key={item}
        className={styles.photoLayer}
        ref={(node) => {
          layers.current[item] = node;
        }}
        data-auth-photo={item}
        style={{
          opacity: item === displayed ? 1 : 0,
          zIndex: item === scene ? 1 : 0,
        }}
      >
        <ParticleImage>
          {/* The mobile layout hides the entire photo surface. Native lazy
              loading skips the desktop download without a viewport listener. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            {...photos[item]}
            alt=""
            fetchPriority={item === displayed ? 'high' : 'auto'}
            onLoad={async (event) => {
              const image = event.currentTarget;
              try {
                await image.decode();
              } catch {
                if (!image.naturalWidth) return;
              }
              setReady((current) => ({ ...current, [item]: image }));
            }}
          />
        </ParticleImage>
      </div>
    ));
}

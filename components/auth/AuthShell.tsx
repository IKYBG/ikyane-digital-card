'use client';
import { getImageProps } from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { AuthHandoffProvider, useAuthHandoff } from './AuthHandoff';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { QardLogo } from '@/components/qard/QardLogo';
import { RouteStage } from '@/components/qard/MotionProvider';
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
          <AuthContent>{children}</AuthContent>
        </section>
      </main>
    </AuthHandoffProvider>
  );
}

function AuthContent({ children }: { children: React.ReactNode }) {
  const { email } = useAuthHandoff();
  const path = usePathname();
  return (
    <RouteStage
      guided={path === '/onboarding' || (path === '/login' && !!email)}
    >
      {children}
    </RouteStage>
  );
}

type Scene = 'signup' | 'login';
const landscapeSizes = 'max(55vw, 178vh)';
const photos = Object.fromEntries(
  (['signup', 'login'] as const).map((scene) => [
    scene,
    {
      landscape: getImageProps({
        alt: '',
        sizes: landscapeSizes,
        src: `/design/qard-shadows-${scene}-landscape.webp`,
        width: 2400,
        height: 1350,
      }).props,
      mobile: getImageProps({
        alt: '',
        sizes: '100vw',
        src: `/design/qard-shadows-${scene}-extended.webp`,
        width: 1920,
        height: 1440,
      }).props,
    },
  ]),
) as Record<
  Scene,
  {
    landscape: ReturnType<typeof getImageProps>['props'];
    mobile: ReturnType<typeof getImageProps>['props'];
  }
>;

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
      duration: reduced ? 0 : 520,
      easing: 'cubic-bezier(.22, 1, .36, 1)',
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
          <picture>
            <source
              media="(min-width: 1001px)"
              srcSet={photos[item].landscape.srcSet}
              sizes={landscapeSizes}
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              {...photos[item].mobile}
              alt=""
              loading="eager"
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
          </picture>
        </ParticleImage>
      </div>
    ));
}

'use client';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { QardLogo } from '@/components/qard/QardLogo';
import { RouteStage } from '@/components/qard/MotionProvider';
import { qardMotion } from '@/lib/qard/motion';
export function AuthShell({ children }: { children: React.ReactNode }) {
  const signup = usePathname() === '/signup';
  const reduced = useReducedMotion();
  return (
    <main className={`auth-scene ${signup ? 'auth-signup' : ''}`}>
      <div className="auth-photograph">
        <AnimatePresence initial={false}>
          <motion.div
            key={signup ? 'signup' : 'login'}
            className="auth-photo-layer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : qardMotion.page }}
          >
            <Image
              src={`/design/rencontre-${signup ? 'signup' : 'login'}.webp`}
              alt="Une rencontre dans une rue ensoleillée"
              fill
              priority
              sizes="(min-width: 1000px) 55vw, 100vw"
            />
          </motion.div>
        </AnimatePresence>
        <div className="auth-photo-caption">
          <p>
            Les belles rencontres
            <br />
            méritent une suite.
          </p>
          <span>Scanne. Une nouvelle façon de se présenter.</span>
        </div>
      </div>
      <header className="auth-topbar">
        <QardLogo />
        <Link className="outline-pill" href="/">
          <ArrowLeft size={19} /> Retour
        </Link>
      </header>
      <section className="auth-paper">
        <svg
          className="paper-wave"
          viewBox="0 0 400 64"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M0 39C85 65 130 44 204 29S336-1 400 0V64H0Z" />
        </svg>
        <RouteStage>{children}</RouteStage>
      </section>
    </main>
  );
}

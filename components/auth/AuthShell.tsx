'use client';
import { LivingWave } from '@/components/qard/LivingWave';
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
              src={`/design/rencontre-selected-${signup ? 'signup' : 'login'}.webp`}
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
        <LivingWave className="paper-wave" />
        <RouteStage>{children}</RouteStage>
      </section>
    </main>
  );
}

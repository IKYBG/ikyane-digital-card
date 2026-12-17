'use client';
import { MotionConfig, motion, useReducedMotion } from 'motion/react';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { qardMotion } from '@/lib/qard/motion';

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  useEffect(() => {
    const sync = () => {
      document.documentElement.dataset.motionPaused = String(document.hidden);
    };
    sync();
    document.documentElement.dataset.motionLite = String(
      navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4,
    );
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);
  useEffect(() => {
    const observer = new IntersectionObserver((entries) =>
      entries.forEach((entry) => {
        (entry.target as HTMLElement).dataset.ambientOffscreen = String(
          !entry.isIntersecting,
        );
      }),
    );
    document
      .querySelectorAll('.auth-photo-layer, .landing-photograph')
      .forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [path]);
  return (
    <MotionConfig reducedMotion="user" transition={qardMotion.spring}>
      {children}
    </MotionConfig>
  );
}
const order = [
  '/dashboard',
  '/dashboard/editor',
  '/dashboard/links',
  '/dashboard/appearance',
  '/dashboard/qr',
  '/dashboard/analytics',
  '/dashboard/settings',
];
/** The shell and navigation persist. Movement follows the order of the destinations. */
export function RouteStage({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const reduced = useReducedMotion();
  const [navigation, setNavigation] = useState({ path, direction: 1 });
  if (navigation.path !== path)
    setNavigation({
      path,
      direction: order.indexOf(path) >= order.indexOf(navigation.path) ? 1 : -1,
    });
  const direction = navigation.direction;
  return (
    <motion.div
      key={path}
      className="route-stage"
      initial={reduced ? false : { opacity: 0.6, x: direction * 12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: qardMotion.page, ease: qardMotion.ease }}
    >
      {children}
    </motion.div>
  );
}

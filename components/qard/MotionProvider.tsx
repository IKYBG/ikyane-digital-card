'use client';
import {
  MotionConfig,
  LazyMotion,
  domAnimation,
  useReducedMotion,
} from 'motion/react';
import { usePathname } from 'next/navigation';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { qardMotion } from '@/lib/qard/motion';
import { publicAuthArrival } from '@/lib/auth/motion';
import { PullToRefresh } from './PullToRefresh';
import { usePressFeedback } from './usePressFeedback';
import { sectionTrail } from '@/lib/qard/route-motion';
import { syncAmbient } from './ambientWindows';
import { RouteReturn } from './RouteReturn';
import { NativeViewport } from './NativeViewport';

const AuthArrivalContext = createContext<{
  begin: () => void;
  consume: () => boolean;
} | null>(null);
export function useAuthArrival() {
  return useContext(AuthArrivalContext);
}

function scene(path: string) {
  if (path.startsWith('/dashboard')) return 'workspace';
  if (
    [
      '/login',
      '/signup',
      '/onboarding',
      '/forgot-password',
      '/reset-password',
    ].includes(path)
  )
    return 'auth';
  if (path.startsWith('/u/')) return 'card';
  return path;
}
export function MotionProvider({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const reduced = useReducedMotion();
  usePressFeedback(reduced);
  const [navigation, setNavigation] = useState<{
    from: string | null;
    to: string;
    trail: string[];
    returning?: boolean;
  }>({ from: null, to: path, trail: sectionTrail([], path) });
  if (navigation.to !== path)
    setNavigation({
      from: navigation.to,
      to: path,
      trail: sectionTrail(navigation.trail, path),
      returning: navigation.trail.slice(0, -1).includes(path),
    });
  const entrance = publicAuthArrival(navigation.from, path);
  const pendingArrival = useRef(false);
  const authArrival = useMemo(
    () => ({
      begin: () => {
        pendingArrival.current = true;
      },
      consume: () => {
        const pending = pendingArrival.current;
        pendingArrival.current = false;
        return pending;
      },
    }),
    [],
  );
  const progress = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sync = () => {
      document.documentElement.dataset.motionPaused = String(document.hidden);
      if (!document.hidden) syncAmbient(document);
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);
  useEffect(() => {
    if (progress.current) progress.current.dataset.pending = 'false';
    let timer: ReturnType<typeof setTimeout>;
    const start = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const a = (event.target as Element).closest('a[href]');
      if (
        !(a instanceof HTMLAnchorElement) ||
        a.target ||
        a.hasAttribute('download')
      )
        return;
      const next = new URL(a.href);
      if (
        next.origin !== location.origin ||
        next.pathname === location.pathname
      )
        return;
      clearTimeout(timer);
      // A local draft guard may cancel navigation after this capture listener.
      timer = setTimeout(() => {
        if (!progress.current || document.querySelector('dialog[open]')) return;
        progress.current.dataset.pending = 'true';
        timer = setTimeout(() => {
          if (progress.current) progress.current.dataset.pending = 'false';
        }, 12000);
      }, 180);
    };
    document.addEventListener('click', start, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('click', start, true);
    };
  }, [path]);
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
    <AuthArrivalContext.Provider value={authArrival}>
      <LazyMotion features={domAnimation} strict>
        <MotionConfig reducedMotion="user" transition={qardMotion.spring}>
          <NativeViewport />
          <PullToRefresh />
          <div
            className="navigation-progress"
            ref={progress}
            aria-hidden="true"
          />
          <RouteReturn path={path} reduced={reduced} trail={navigation.trail}>
            <div
              key={scene(path)}
              className="qard-scene"
              data-section-return={navigation.returning || undefined}
              data-auth-arrival={entrance ?? undefined}
            >
              {children}
            </div>
          </RouteReturn>
        </MotionConfig>
      </LazyMotion>
    </AuthArrivalContext.Provider>
  );
}

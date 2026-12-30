'use client';
import { haptic } from '@/lib/qard/haptics';
import { useEffect, useRef, useState, useTransition } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowDown, Check, WifiOff } from 'lucide-react';
import { bindEdgeBounce } from '@/lib/qard/edge-bounce';
import { bindPullRefresh, PULL_THRESHOLD } from '@/lib/qard/pull-refresh';
import styles from './PullToRefresh.module.css';

type Phase = 'idle' | 'pulling' | 'ready' | 'refreshing' | 'done' | 'error';
export function PullToRefresh() {
  const router = useRouter();
  const path = usePathname();
  useEffect(bindEdgeBounce, [path]);
  const [phase, setPhase] = useState<Phase>('idle');
  const phaseRef = useRef<Phase>('idle');
  const indicator = useRef<HTMLDivElement>(null);
  const [pending, startTransition] = useTransition();
  const began = useRef(0);
  const observedPending = useRef(false);
  useEffect(() => {
    if (pending) observedPending.current = true;
    else if (observedPending.current && phaseRef.current === 'refreshing') {
      // Let the ring finish its first sweep without delaying the refreshed data.
      const timer = window.setTimeout(
        () => {
          if (phaseRef.current !== 'refreshing') return;
          observedPending.current = false;
          phaseRef.current = 'done';
          setPhase('done');
        },
        Math.max(0, 360 - (performance.now() - began.current)),
      );
      return () => clearTimeout(timer);
    }
  }, [pending]);
  useEffect(() => {
    let frame = 0;
    let distance = 0;
    const change = (next: Phase) => {
      if (phaseRef.current === next) return;
      phaseRef.current = next;
      setPhase(next);
    };
    const paint = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        indicator.current?.toggleAttribute('data-in-header', distance >= 22);
        indicator.current?.style.setProperty('--pull', `${distance}px`);
        indicator.current?.style.setProperty(
          '--progress',
          String(Math.min(1, distance / PULL_THRESHOLD)),
        );
      });
    };
    observedPending.current = false;
    change('idle');
    indicator.current?.style.setProperty('--pull', '0px');
    const root = document.documentElement;
    root.classList.add(styles.enabled);
    const refresh = () => {
      if (
        phaseRef.current === 'refreshing' ||
        document.querySelector('dialog[open]')
      )
        return;
      distance = 59;
      paint();
      if (!navigator.onLine) {
        change('error');
        return;
      }
      observedPending.current = false;
      began.current = performance.now();
      haptic('light');
      change('refreshing');
      startTransition(() => router.refresh());
    };
    window.addEventListener('qard:refresh', refresh);
    const cleanup = bindPullRefresh({
      canStart: () => ['idle', 'pulling', 'ready'].includes(phaseRef.current),
      move: (next) => {
        distance = next;
        change(next >= PULL_THRESHOLD ? 'ready' : 'pulling');
        paint();
      },
      release: (armed) => {
        if (armed) refresh();
        else {
          distance = 0;
          observedPending.current = false;
          change('idle');
          paint();
        }
      },
    });
    return () => {
      cleanup();
      window.removeEventListener('qard:refresh', refresh);
      cancelAnimationFrame(frame);
      root.classList.remove(styles.enabled);
    };
  }, [path, router]);
  useEffect(() => {
    if (!['refreshing', 'done', 'error'].includes(phase)) return;
    const timer = setTimeout(
      () => {
        const next = phase === 'refreshing' ? 'error' : 'idle';
        phaseRef.current = next;
        setPhase(next);
        if (next === 'idle')
          indicator.current?.style.setProperty('--pull', '0px');
      },
      phase === 'refreshing' ? 12000 : phase === 'error' ? 3200 : 760,
    );
    return () => clearTimeout(timer);
  }, [phase]);
  const message =
    phase === 'ready'
      ? 'Relâchez pour actualiser'
      : phase === 'refreshing'
        ? 'Actualisation…'
        : phase === 'done'
          ? 'À jour'
          : phase === 'error'
            ? 'Actualisation indisponible. Réessayez.'
            : 'Tirez pour actualiser';
  return (
    <div
      ref={indicator}
      className={styles.indicator}
      data-phase={phase}
      aria-hidden={phase === 'idle'}
    >
      <span className={styles.ring} aria-hidden="true">
        <svg className={styles.arc} viewBox="0 0 36 36">
          <circle cx="18" cy="18" r="16" pathLength="1" />
        </svg>
        <ArrowDown className={styles.arrow} size={17} />
        {phase === 'done' && <Check className={styles.result} size={20} />}
        {phase === 'error' && <WifiOff className={styles.result} size={19} />}
      </span>
      <output
        className={phase === 'error' ? styles.error : 'sr-only'}
        aria-live="polite"
      >
        {phase === 'idle' ? '' : message}
      </output>
    </div>
  );
}

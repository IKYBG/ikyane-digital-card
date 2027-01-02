'use client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Loader2 } from 'lucide-react';
import { haptic } from '@/lib/qard/haptics';
import type { SocialProvider } from '@/lib/auth/providers';
import { startSocialAuth, supportsSocialAuth } from '@/lib/auth/social';
import styles from './social.module.css';

const names = { apple: 'Apple', google: 'Google' };
const subscribe = () => () => {};
const supported = () => supportsSocialAuth(window);
function Brand({ provider }: { provider: SocialProvider }) {
  return provider === 'apple' ? (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
      <path
        d="M17.05 12.54c-.03-2.85 2.33-4.23 2.44-4.3-1.34-1.96-3.42-2.23-4.16-2.26-1.75-.19-3.45 1.05-4.34 1.05-.9 0-2.27-1.03-3.74-1-1.9.03-3.68 1.13-4.66 2.84-2 3.47-.51 8.57 1.4 11.37.96 1.38 2.08 2.9 3.55 2.84 1.44-.06 1.98-.91 3.72-.91 1.73 0 2.23.91 3.74.88 1.54-.03 2.52-1.38 3.44-2.77 1.1-1.58 1.54-3.15 1.56-3.23-.04-.01-2.91-1.11-2.95-4.51ZM14.3 4.13C15.08 3.16 15.62 1.85 15.47.55c-1.13.05-2.55.79-3.36 1.74-.72.83-1.37 2.2-1.2 3.45 1.27.1 2.58-.64 3.39-1.61Z"
        transform="translate(1 0)"
      />
    </svg>
  ) : (
    <svg aria-hidden="true" viewBox="0 0 18 18">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.49h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.91c1.7-1.57 2.69-3.88 2.69-6.63Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.81 5.96-2.18l-2.91-2.26c-.81.54-1.84.86-3.05.86-2.34 0-4.32-1.58-5.03-3.71H.96v2.33A9 9 0 0 0 9 18Z"
      />
      <path
        fill="#FBBC05"
        d="M3.97 10.71a5.4 5.4 0 0 1 0-3.42V4.96H.96a9 9 0 0 0 0 8.08Z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.51.45 3.44 1.34l2.58-2.58A8.63 8.63 0 0 0 9 0 9 9 0 0 0 .96 4.96l3.01 2.33A5.37 5.37 0 0 1 9 3.58Z"
      />
    </svg>
  );
}
export function SocialAuth({
  providers,
  disabled,
  onBusy,
  onError,
}: {
  providers: SocialProvider[];
  disabled: boolean;
  onBusy: (busy: boolean) => void;
  onError: (error: string) => void;
}) {
  const available = useSyncExternalStore(subscribe, supported, () => true);
  const [active, setActive] = useState<SocialProvider | null>(null);
  const running = useRef(false);
  useEffect(() => {
    if (!active) return;
    function reset() {
      running.current = false;
      setActive(null);
      onBusy(false);
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) reset();
    }
    window.addEventListener('pageshow', restore);
    const timer = window.setTimeout(
      () => {
        reset();
        onError('La connexion a pris trop de temps. Réessayez.');
      },
      'qardSignIn' in window ? 300000 : 15000,
    );
    return () => {
      window.removeEventListener('pageshow', restore);
      window.clearTimeout(timer);
    };
  }, [active, onBusy, onError]);
  if (!available || !providers.length) return null;
  async function open(provider: SocialProvider) {
    if (running.current || disabled) return;
    running.current = true;
    setActive(provider);
    onError('');
    onBusy(true);
    haptic('light');
    try {
      if ((await startSocialAuth(provider, window)) === 'opening') return;
    } catch {
      if (running.current)
        onError(
          'Connexion avec ' +
            names[provider] +
            ' indisponible. Réessayez ou utilisez votre e-mail.',
        );
    }
    running.current = false;
    onBusy(false);
    setActive(null);
  }
  return (
    <div className={styles.group}>
      <span aria-hidden="true" className={styles.divider}>
        ou
      </span>
      {providers.map((provider) => (
        <button
          key={provider}
          type="button"
          className={styles.option}
          data-provider={provider}
          disabled={disabled || !!active}
          aria-busy={active === provider}
          onClick={() => void open(provider)}
        >
          {active === provider ? (
            <Loader2 aria-hidden="true" className={styles.loader} />
          ) : (
            <Brand provider={provider} />
          )}
          <span aria-live="polite">
            {active === provider
              ? 'Ouverture de ' + names[provider] + '…'
              : 'Continuer avec ' + names[provider]}
          </span>
        </button>
      ))}
    </div>
  );
}

'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence } from 'motion/react';
import { Check } from 'lucide-react';
import { CardSheet } from '@/components/qard/CardSheet';
import { themeFields } from '@/lib/qard/appearance';
import { haptic } from '@/lib/qard/haptics';
import { emptyCatalog } from '@/lib/qard/services';
import type { QardData } from '@/types/database';
import { LinksManager } from './LinksManager';
import { ServiceManager } from './ServiceManager';
import {
  BannerVisibilityError,
  MediaUploader,
  saveProfileMedia,
} from './MediaUploader';
import { styleSave } from './style-save';
import type { Step, Theme } from './FirstSteps';
import s from './FirstSteps.module.css';

export default function FirstStepsEditors({
  data,
  step,
  theme,
  setTheme,
  saved,
  close,
}: {
  data: QardData;
  step: Step;
  theme: Theme;
  setTheme: (choice: Theme) => void;
  saved: (next: QardData) => void;
  close: () => void;
}) {
  const { profile, appearance, links, services } = data;
  const router = useRouter();
  const [present, setPresent] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const writing = useRef(false);
  function dismiss() {
    if (!writing.current) setPresent(false);
  }

  if (step === 'link')
    return (
      <LinksManager
        profile={profile}
        initialLinks={links}
        appearance={appearance}
        services={services}
        quick={{
          close,
          saved: (link) => saved({ ...data, links: [...links, link] }),
        }}
      />
    );
  if (step === 'service')
    return (
      <ServiceManager
        initial={services ?? emptyCatalog}
        published={profile.published}
        quick={{
          close,
          saved: (catalog) => saved({ ...data, services: catalog }),
        }}
      />
    );

  async function applyTheme() {
    if (writing.current) return;
    writing.current = true;
    setBusy(true);
    setError('');
    const store = styleSave(profile.id, appearance, () => router.refresh());
    const next = { ...store.read().appearance, ...themeFields(theme) };
    store.choose(next);
    await store.flush();
    const result = store.read();
    writing.current = false;
    setBusy(false);
    if (result.status !== 'saved') {
      if (result.status === 'error') store.discard();
      setError('Thème non enregistré. Réessayez.');
      return;
    }
    saved({ ...data, appearance: result.appearance });
    haptic('success');
    dismiss();
  }
  async function persistBanner(url: string | null) {
    if (!url) return;
    try {
      await saveProfileMedia(
        profile.id,
        'banner_url',
        url,
        appearance.show_banner,
      );
      saved({
        ...data,
        profile: { ...profile, banner_url: url },
        appearance: { ...appearance, show_banner: true },
      });
    } catch (reason) {
      if (reason instanceof BannerVisibilityError) router.refresh();
      throw reason;
    }
  }

  return (
    <AnimatePresence onExitComplete={close}>
      {present && (
        <CardSheet
          title={step === 'theme' ? 'Clair ou sombre ?' : 'Votre bannière'}
          onClose={dismiss}
          busy={busy}
        >
          {step === 'theme' ? (
            <>
              <p className={s.hint}>
                Retrouvez les deux thèmes dans Modifier › Style.
              </p>
              <div className={s.themes}>
                {(['qard-light', 'qard-dark'] as const).map((id) => (
                  <button
                    key={id}
                    type="button"
                    disabled={busy}
                    aria-pressed={theme === id}
                    onClick={() => {
                      if (theme !== id) haptic('selection');
                      setTheme(id);
                      setError('');
                    }}
                  >
                    <span aria-hidden data-light={id === 'qard-light'} />
                    {id === 'qard-light' ? 'Clair' : 'Sombre'}
                    {theme === id && (
                      <i aria-hidden>
                        <Check size={14} />
                      </i>
                    )}
                  </button>
                ))}
              </div>
              {error && <p role="alert">{error}</p>}
              <button
                type="button"
                className={s.primary}
                disabled={busy}
                onClick={applyTheme}
              >
                {busy ? 'Enregistrement…' : 'Appliquer le thème'}
              </button>
            </>
          ) : (
            <div className={s.banner}>
              <p className={s.hint}>
                Les couleurs de Qard s’adaptent à votre photo.
              </p>
              <MediaUploader
                bucket="banners"
                label="la bannière"
                userId={profile.user_id}
                value={profile.banner_url}
                maxMb={8}
                onChange={persistBanner}
                variant="guide"
                onComplete={() => {
                  dismiss();
                  router.refresh();
                }}
              />
            </div>
          )}
        </CardSheet>
      )}
    </AnimatePresence>
  );
}

'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { bannerSizes } from '@/lib/qard/preview-images';
import { bannerSaved } from './BannerPalette';
import { useRouter } from 'next/navigation';
import { AnimatePresence } from 'motion/react';
import { Check, RefreshCw } from 'lucide-react';
import { CardSheet } from '@/components/qard/CardSheet';
import { themeFields } from '@/lib/qard/appearance';
import { haptic } from '@/lib/qard/haptics';
import { emptyCatalog } from '@/lib/qard/services';
import type { QardData } from '@/types/database';
import { LinksManager, type LinkDrafts } from './LinksManager';
import { ServiceManager } from './ServiceManager';
import {
  BannerVisibilityError,
  MediaUploader,
  saveProfileMedia,
} from './MediaUploader';
import { starterBanners } from './first-steps';
import { styleSave } from './style-save';
import type { Step, Theme } from './FirstSteps';
import s from './FirstSteps.module.css';

export default function FirstStepsEditors({
  linkDrafts,
  banner,
  setBanner,
  data,
  step,
  theme,
  setTheme,
  saved,
  close,
}: {
  linkDrafts: LinkDrafts;
  banner: string | null;
  setBanner: (url: string | null) => void;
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
  const restore = useRef<{ url: string | null } | null>(null);
  const choice = useRef(0);
  const [pending, setPending] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState<Record<string, boolean>>({});
  function revert() {
    ++choice.current;
    if (restore.current) {
      bannerSaved(restore.current.url);
      restore.current = null;
    }
  }
  useEffect(() => revert, []);
  function dismiss() {
    if (writing.current) return;
    if (step === 'banner') {
      revert();
      setBanner(null);
    }
    setPresent(false);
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
          drafts: linkDrafts,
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
    if (theme === appearance.theme) {
      dismiss();
      return;
    }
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
      restore.current = null;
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

  const selected =
    banner ?? (appearance.show_banner ? profile.banner_url : null);
  const canApply =
    banner && (!appearance.show_banner || banner !== profile.banner_url);
  async function tryBanner(url: string, image: HTMLImageElement | null) {
    if (
      !image ||
      writing.current ||
      (url === selected && !pending && !unavailable[url])
    )
      return;
    const token = ++choice.current;
    setError('');
    setPending(url);
    try {
      // Reassigning src retries the same responsive resource only on demand.
      if (image.complete && !image.naturalWidth)
        image.src = image.currentSrc || url;
      if (!image.complete || !image.naturalWidth) await image.decode();
      if (unavailable[url])
        setUnavailable((previous) => ({ ...previous, [url]: false }));
      if (token !== choice.current) return;
      restore.current ??= { url: profile.banner_url };
      setBanner(url);
      bannerSaved(url);
      haptic('selection');
    } catch {
      if (token === choice.current)
        setError('Fond indisponible. Essayez-en un autre.');
    } finally {
      if (token === choice.current) setPending(null);
    }
  }
  async function applyBanner() {
    if (writing.current || !canApply || pending || !banner) return;
    writing.current = true;
    setBusy(true);
    setError('');
    try {
      await persistBanner(banner);
      haptic('light');
      setPresent(false);
      router.refresh();
    } catch (reason) {
      setError(
        reason instanceof BannerVisibilityError
          ? reason.message
          : 'Fond non enregistré. Réessayez.',
      );
      setBusy(false);
    } finally {
      writing.current = false;
    }
  }

  return (
    <AnimatePresence onExitComplete={close}>
      {present && (
        <CardSheet
          title={
            step === 'theme'
              ? 'Clair ou sombre ?'
              : step === 'manage'
                ? 'Mes services'
                : 'Votre bannière'
          }
          onClose={dismiss}
          preview={step !== 'manage'}
          busy={busy}
        >
          {step === 'manage' ? (
            <>
              <p className={s.hint}>
                {services?.visible
                  ? 'Votre liste est complète. Modifiez un service existant pour le remplacer.'
                  : 'Vos services sont masqués. Vous pouvez les afficher quand vous le souhaitez.'}
              </p>
              <Link
                className={s.primary}
                href="/dashboard/services"
                scroll={false}
                onNavigate={() => haptic('selection')}
              >
                Gérer mes services
              </Link>
            </>
          ) : step === 'theme' ? (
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
                {busy
                  ? 'Enregistrement…'
                  : theme === appearance.theme
                    ? 'Garder ce thème'
                    : 'Appliquer le thème'}
              </button>
            </>
          ) : (
            <div className={s.banner}>
              <p className={s.hint}>
                {appearance.show_banner
                  ? 'Les couleurs de Qard suivent votre bannière.'
                  : 'Votre nouvelle bannière sera visible sur votre carte.'}
              </p>
              <div className={s.choices}>
                {starterBanners.map(([name, url]) => (
                  <button
                    type="button"
                    key={url}
                    aria-label={
                      unavailable[url] ? 'Réessayer le fond ' + name : undefined
                    }
                    aria-pressed={selected === url}
                    disabled={busy}
                    aria-busy={pending === url}
                    onClick={(event) =>
                      void tryBanner(
                        url,
                        event.currentTarget.querySelector('img'),
                      )
                    }
                  >
                    <span>
                      <Image
                        src={url}
                        className={unavailable[url] ? s.unavailable : undefined}
                        onError={() =>
                          setUnavailable((previous) => ({
                            ...previous,
                            [url]: true,
                          }))
                        }
                        alt=""
                        sizes={bannerSizes}
                        fill
                        loading="eager"
                      />
                      {unavailable[url] && <RefreshCw size={18} aria-hidden />}
                      {selected === url && !unavailable[url] && (
                        <i aria-hidden>
                          <Check size={14} />
                        </i>
                      )}
                    </span>
                    {unavailable[url] ? 'Réessayer' : name}
                  </button>
                ))}
              </div>
              {error && <p role="alert">{error}</p>}
              <button
                type="button"
                className={s.primary}
                onClick={applyBanner}
                disabled={!canApply || busy || Boolean(pending)}
              >
                {busy
                  ? 'Enregistrement…'
                  : pending
                    ? 'Chargement…'
                    : 'Appliquer ce fond'}
              </button>
              <MediaUploader
                bucket="banners"
                label="la bannière"
                userId={profile.user_id}
                value={profile.banner_url}
                maxMb={8}
                onChange={persistBanner}
                variant="guide"
                disabled={busy || Boolean(pending)}
                onComplete={() => {
                  setPresent(false);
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

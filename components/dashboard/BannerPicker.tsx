'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { AnimatePresence } from 'motion/react';
import { Check, RefreshCw } from 'lucide-react';
import { CardSheet } from '@/components/qard/CardSheet';
import { bannerSizes } from '@/lib/qard/preview-images';
import { haptic } from '@/lib/qard/haptics';
import type { QardData } from '@/types/database';
import { bannerSaved } from './BannerPalette';
import {
  BannerVisibilityError,
  MediaUploader,
  saveProfileMedia,
} from './MediaUploader';
import { starterBanners, withBanner } from './banners';
import s from './FirstSteps.module.css';

export default function BannerPicker({
  data,
  banner,
  setBanner,
  saved,
  close,
  allowRecrop = false,
}: {
  data: QardData;
  banner: string | null;
  setBanner: (url: string | null) => void;
  saved: (next: QardData) => void;
  close: () => void;
  allowRecrop?: boolean;
}) {
  const { profile, appearance } = data;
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
    revert();
    setBanner(null);
    setPresent(false);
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
      saved(withBanner(data, url));
      setBanner(null);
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
        <CardSheet title="Votre bannière" onClose={dismiss} busy={busy} preview>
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
              recropSource={allowRecrop && profile.banner_url ? selected : null}
              disabled={busy || Boolean(pending)}
              onComplete={() => {
                setPresent(false);
                router.refresh();
              }}
            />
          </div>
        </CardSheet>
      )}
    </AnimatePresence>
  );
}

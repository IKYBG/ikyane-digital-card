'use client';
import { haptic } from '@/lib/qard/haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Eye, X, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { QardDialog } from './QardDialog';
import { BannerScene } from './BannerScene';
import type { BannerColour } from '@/lib/qard/banner-palette';
import { warmImage, bannerSizes, avatarSizes } from '@/lib/qard/preview-images';
import { warmRelief } from '@/lib/qard/ornament-relief';
import { cardTheme, resolveAppearance } from '@/lib/qard/appearance';
import { PreviewPrimer } from './PreviewPrimer';
import { cachedBannerColour, sampleBanner } from '@/lib/qard/banner-sample';
import { cachedTrace, loadTrace } from '@/lib/qard/ornament-traces';
import { preparePreviewAssets } from '@/lib/qard/preview-assets';
import { ornamentId } from '@/lib/qard/ornaments';
import type { QardData } from '@/types/database';
// Keep the resolved component, not a second lazy wrapper that can suspend on
// its first mount even after the underlying import has been warmed.
type PreviewComponent = typeof import('./QardPreview').QardPreview;
let readyPreview: PreviewComponent | undefined;
let loading: Promise<PreviewComponent> | undefined;
function loadPreview() {
  return (loading ??= import('./QardPreview')
    .then((m) => (readyPreview = m.QardPreview))
    .catch((error) => {
      loading = undefined;
      throw error;
    }));
}
// The dashboard has multiple triggers for the same card. Share the in-flight
// work from hover/focus/touch without retaining a failed or stale palette.
let active:
  | {
      motif: string;
      banner: string | null;
      request: ReturnType<typeof preparePreviewAssets<PreviewComponent>>;
    }
  | undefined;
function requestCard(
  motif: ReturnType<typeof ornamentId>,
  banner: string | null,
) {
  if (active?.motif === motif && active.banner === banner)
    return active.request;
  void warmRelief(motif);
  const request = preparePreviewAssets(
    loadPreview(),
    motif === 'none' ? Promise.resolve() : loadTrace(motif),
    banner ? sampleBanner(banner).catch(() => null) : Promise.resolve(null),
  );
  active = { motif, banner, request };
  const clear = () => {
    if (active?.request === request) active = undefined;
  };
  void request.then(clear, clear);
  return request;
}
export function QardPreviewDialog({
  data,
  label = 'Aperçu',
  primeStyle = false,
  triggerClassName,
  initialServices = false,
  initialSide = 'front',
  focusLinkId,
  children,
}: {
  data: QardData;
  label?: string;
  primeStyle?: boolean;
  triggerClassName?: string;
  initialServices?: boolean;
  initialSide?: 'front' | 'back';
  focusLinkId?: string;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState<{ origin: DOMRect | null } | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [failed, setFailed] = useState(false);
  const motif = ornamentId(data.appearance.ornament);
  const [initialColour, setInitialColour] = useState<BannerColour | null>();
  const mounted = useRef(true);
  const attempt = useRef(0);
  const opening = useRef(false);
  const origin = useRef<DOMRect | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const invalidateOpening = useCallback(() => {
    attempt.current++;
    opening.current = false;
  }, []);
  const [Preview, setPreview] = useState<typeof readyPreview>(
    () => readyPreview,
  );
  const banner = data.profile.banner_url;
  const avatar = data.profile.avatar_url;
  const showBanner = data.appearance.show_banner;
  const material = cardTheme(data.appearance);
  const accent = resolveAppearance(data.appearance).accent;
  const [prime, setPrime] = useState<BannerColour | null>();
  const finishPrime = useCallback(() => setPrime(undefined), []);
  const prepare = useCallback(() => {
    if (
      !readyPreview ||
      (motif !== 'none' && !cachedTrace(motif)) ||
      (banner && cachedBannerColour(banner) === undefined)
    )
      void requestCard(motif, banner).catch(() => {});
    if (showBanner) warmImage(banner, bannerSizes);
    warmImage(avatar, avatarSizes);
  }, [motif, banner, showBanner, avatar]);
  useEffect(() => {
    mounted.current = true;
    let visible = typeof IntersectionObserver === 'undefined';
    const observer =
      !visible && trigger.current
        ? new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
          })
        : null;
    if (trigger.current) observer?.observe(trigger.current);
    // Fetch the split preview before interaction, without mounting its SVG.
    const timer = setTimeout(() => {
      if (visible) prepare();
    }, 180);
    const primeWhenIdle = () => {
      if (
        motif === 'none' ||
        document.hidden ||
        opening.current ||
        !visible ||
        typeof Worker === 'undefined' ||
        typeof OffscreenCanvas === 'undefined' ||
        typeof createImageBitmap === 'undefined' ||
        document.querySelector('dialog.q-preview-dialog[open]')
      )
        return;
      const colour = banner ? cachedBannerColour(banner) : null;
      if (colour !== undefined) setPrime(colour);
    };
    let idle: number | undefined;
    const delay = setTimeout(
      () => {
        if (typeof window.requestIdleCallback === 'function')
          idle = window.requestIdleCallback(primeWhenIdle, { timeout: 800 });
        else primeWhenIdle();
      },
      primeStyle ? 320 : 550,
    );
    return () => {
      if (idle !== undefined) window.cancelIdleCallback(idle);
      observer?.disconnect();
      clearTimeout(delay);
      mounted.current = false;
      invalidateOpening();
      clearTimeout(timer);
    };
  }, [prepare, invalidateOpening, motif, banner, material, accent, primeStyle]);
  const showPreview = async () => {
    if (opening.current) return;
    opening.current = true;
    const current = ++attempt.current;
    setFailed(false);
    const colour = banner ? cachedBannerColour(banner) : null;
    // Keep an already prepared preview in the original click update.
    if (
      readyPreview &&
      colour !== undefined &&
      (motif === 'none' || cachedTrace(motif))
    ) {
      setPreview(() => readyPreview);
      setInitialColour(colour);
      setOpen({ origin: origin.current });
      opening.current = false;
      haptic('soft');
      return;
    }
    setPreparing(true);
    try {
      const { Component, initialColour } = await requestCard(motif, banner);
      if (mounted.current && current === attempt.current) {
        setPreview(() => Component);
        setInitialColour(initialColour);
        setOpen({ origin: origin.current });
        haptic('soft');
      }
    } catch {
      if (mounted.current && current === attempt.current) setFailed(true);
    } finally {
      if (mounted.current && current === attempt.current) {
        opening.current = false;
        setPreparing(false);
      }
    }
  };
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={triggerClassName ?? 'overview-preview-button'}
        onClick={(event) => {
          if (!event.detail) origin.current = null;
          void showPreview();
        }}
        disabled={preparing}
        aria-busy={preparing}
        onPointerEnter={prepare}
        onPointerDown={(event) => {
          origin.current = event.currentTarget.getBoundingClientRect();
          prepare();
        }}
        onFocus={prepare}
        aria-haspopup="dialog"
      >
        {children ?? (
          <>
            {label}{' '}
            {preparing ? (
              <Loader2 className="spin" size={18} />
            ) : (
              <Eye size={18} strokeWidth={1.7} />
            )}
          </>
        )}
      </button>
      {prime !== undefined && (
        <PreviewPrimer
          motif={motif}
          material={material}
          accent={accent}
          styleCard={primeStyle}
          colour={prime}
          done={finishPrime}
        />
      )}
      {failed && <p role="alert">L’aperçu n’a pas pu se charger. Réessayez.</p>}
      <AnimatePresence
        onExitComplete={() =>
          requestAnimationFrame(() =>
            trigger.current?.focus({ preventScroll: true }),
          )
        }
      >
        {open && Preview && (
          <QardDialog
            label="Aperçu de ma Qard"
            className="q-preview-dialog"
            pullToClose
            surfaceMotion
            origin={open.origin}
            compositorMotion
            prepareBeforeReveal
            onClose={() => setOpen(null)}
          >
            <div className="q-preview-layout">
              <BannerScene
                banner={data.profile.banner_url}
                initialColour={initialColour}
                className="q-preview-surface"
              >
                <button
                  className="q-preview-close"
                  type="button"
                  onClick={() => {
                    haptic('soft');
                    setOpen(null);
                  }}
                  aria-label="Fermer l’aperçu"
                >
                  <X size={22} />
                </button>
                <Preview
                  data={data}
                  initialServices={initialServices}
                  initialSide={initialSide}
                  focusLinkId={focusLinkId}
                  modalPreview
                />
              </BannerScene>
              {data.profile.show_branding && (
                <Link className="q-preview-branding" href="/">
                  Créé avec <b>Qard</b>
                </Link>
              )}
            </div>
          </QardDialog>
        )}
      </AnimatePresence>
    </>
  );
}

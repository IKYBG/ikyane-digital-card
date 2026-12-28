'use client';
import { haptic } from '@/lib/qard/haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Eye, X, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { QardDialog } from './QardDialog';
import { BannerScene } from './BannerScene';
import type { BannerColour } from '@/lib/qard/banner-palette';
import { sampleBanner } from '@/lib/qard/banner-sample';
import { loadTrace } from '@/lib/qard/ornament-traces';
import { preparePreviewAssets } from '@/lib/qard/preview-assets';
import { ornamentId } from '@/lib/qard/ornaments';
import type { QardData } from '@/types/database';
// Keep the resolved component, not a second lazy wrapper that can suspend on
// its first mount even after the underlying import has been warmed.
let readyPreview: typeof import('./QardPreview').QardPreview | undefined;
const loadPreview = () =>
  readyPreview
    ? Promise.resolve(readyPreview)
    : import('./QardPreview').then((m) => (readyPreview = m.QardPreview));
export function QardPreviewDialog({
  data,
  label = 'Aperçu',
  triggerClassName,
  initialSide = 'front',
  focusLinkId,
  children,
}: {
  data: QardData;
  label?: string;
  triggerClassName?: string;
  initialSide?: 'front' | 'back';
  focusLinkId?: string;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [failed, setFailed] = useState(false);
  const motif = ornamentId(data.appearance.ornament);
  const [initialColour, setInitialColour] = useState<BannerColour | null>();
  const mounted = useRef(true);
  const attempt = useRef(0);
  const opening = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const invalidateOpening = useCallback(() => {
    attempt.current++;
    opening.current = false;
  }, []);
  const [Preview, setPreview] = useState<typeof readyPreview>(
    () => readyPreview,
  );
  const warmPreview = useCallback(() => {
    return preparePreviewAssets(
      loadPreview(),
      motif === 'none' ? Promise.resolve() : loadTrace(motif),
      data.profile.banner_url
        ? sampleBanner(data.profile.banner_url).catch(() => null)
        : Promise.resolve(null),
    );
  }, [motif, data.profile.banner_url]);
  const prepare = useCallback(() => {
    void warmPreview().catch(() => {});
  }, [warmPreview]);
  useEffect(() => {
    mounted.current = true;
    // Fetch the split preview before interaction, without mounting its SVG.
    const timer = setTimeout(prepare, 600);
    return () => {
      mounted.current = false;
      invalidateOpening();
      clearTimeout(timer);
    };
  }, [prepare, invalidateOpening]);
  const showPreview = async () => {
    if (opening.current) return;
    opening.current = true;
    const current = ++attempt.current;
    setPreparing(true);
    setFailed(false);
    try {
      const { Component, initialColour } = await warmPreview();
      if (mounted.current && current === attempt.current) {
        setPreview(() => Component);
        setInitialColour(initialColour);
        setOpen(true);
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
        onClick={showPreview}
        disabled={preparing}
        aria-busy={preparing}
        onPointerEnter={prepare}
        onPointerDown={prepare}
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
            surfaceMotion
            compositorMotion
            prepareBeforeReveal
            onClose={() => setOpen(false)}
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
                  onClick={() => setOpen(false)}
                  aria-label="Fermer l’aperçu"
                >
                  <X size={22} />
                </button>
                <Preview
                  data={data}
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

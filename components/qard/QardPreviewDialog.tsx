'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Eye, X } from 'lucide-react';
import { QardDialog } from './QardDialog';
import { BannerScene } from './BannerScene';
import type { BannerColour } from '@/lib/qard/banner-palette';
import { cachedBannerColour, sampleBanner } from '@/lib/qard/banner-sample';
import { cachedTrace, loadTrace } from '@/lib/qard/ornament-traces';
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
  label = 'Voir ma Qard',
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
  const [readyMotif, setReadyMotif] = useState<string>();
  const motif = ornamentId(data.appearance.ornament);
  const surfaceReady =
    motif === 'none' || readyMotif === motif || !!cachedTrace(motif);
  const [initialColour, setInitialColour] = useState<BannerColour | null>();
  const mounted = useRef(true);
  const [Preview, setPreview] = useState<typeof readyPreview>(
    () => readyPreview,
  );
  const warmPreview = useCallback(() => {
    // Palette sampling is optional work, never a gate on opening the dialog.
    if (data.profile.banner_url)
      void sampleBanner(data.profile.banner_url).catch(() => {});
    if (motif !== 'none')
      void loadTrace(motif)
        .then(() => {
          if (mounted.current) setReadyMotif(motif);
        })
        .catch(() => {});
    return loadPreview();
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
      clearTimeout(timer);
    };
  }, [prepare]);
  const showPreview = async () => {
    setPreparing(true);
    setFailed(false);
    try {
      const Component = await warmPreview();
      if (mounted.current) {
        setPreview(() => Component);
        setInitialColour(
          data.profile.banner_url
            ? cachedBannerColour(data.profile.banner_url)
            : null,
        );
        setOpen(true);
      }
    } catch {
      if (mounted.current) setFailed(true);
    } finally {
      if (mounted.current) setPreparing(false);
    }
  };
  return (
    <>
      <button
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
            {label} <Eye size={18} strokeWidth={1.7} />
          </>
        )}
      </button>
      {failed && <p role="alert">L’aperçu n’a pas pu se charger. Réessayez.</p>}
      <AnimatePresence>
        {open && Preview && (
          <QardDialog
            label="Aperçu de ma Qard"
            className="q-preview-dialog"
            surfaceMotion
            surfaceReady={surfaceReady}
            onClose={() => setOpen(false)}
          >
            <div>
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
                />
              </BannerScene>
            </div>
          </QardDialog>
        )}
      </AnimatePresence>
    </>
  );
}
